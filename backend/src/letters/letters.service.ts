import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryStatus,
  LetterStatus,
  LetterVisibility,
  ModerationAction,
  ModerationStatus,
  NotificationType,
  QueueItemType,
  QueueStatus,
  ReportTargetType,
  SavedItemType,
} from '@prisma/client';
import { reactionsFor } from '../perspectives/reactions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModerationService } from '../moderation/moderation.service.js';
import { BlocksService } from '../blocks/blocks.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import { pageArgs } from '../common/dto/page-query.dto.js';
import type {
  CreateLetterDto,
  ListLettersQueryDto,
  ReceiveLetterDto,
  ReplyLetterDto,
} from './dto/letter.dto.js';

@Injectable()
export class LettersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
    private readonly blocksService: BlocksService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listPublicLetters(
    session: ActiveAnonymousSession | null,
    query: ListLettersQueryDto,
  ) {
    const blockedIds = session
      ? await this.blocksService.getExcludedUserIds(session.anonymousUserId)
      : [];

    const letters = await this.prisma.letter.findMany({
      where: {
        visibility: LetterVisibility.PUBLIC,
        status: LetterStatus.PUBLISHED,
        moderationStatus: ModerationStatus.APPROVED,
        deletedAt: null,
        ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
        ...(query.category ? { category: query.category } : {}),
        AND: [
          ...(query.country && query.country !== 'ANY'
            ? [{ OR: [{ originCountry: query.country }, { countryPreference: query.country }] }]
            : []),
          ...(query.search?.trim()
            ? [{ OR: [{ title: { contains: query.search.trim() } }, { content: { contains: query.search.trim() } }] }]
            : []),
        ],
      },
      ...pageArgs(query),
      select: {
        id: true,
        publicId: true,
        authorId: true,
        title: true,
        content: true,
        category: true,
        visibility: true,
        originCountry: true,
        countryPreference: true,
        allowReplies: true,
        createdAt: true,
        _count: { select: { replies: true } },
      },
    });

    const savedMap = new Map<number, string>();
    if (session && letters.length > 0) {
      const saved = await this.prisma.savedItem.findMany({
        where: {
          anonymousUserId: session.anonymousUserId,
          itemType: SavedItemType.LETTER,
          letterId: { in: letters.map((l) => l.id) },
        },
        select: { letterId: true, publicId: true },
      });
      for (const s of saved) {
        if (s.letterId) {
          savedMap.set(s.letterId, s.publicId);
        }
      }
    }

    const reactions=await reactionsFor(this.prisma,'letter',letters,session?.anonymousUserId);
    return letters.map((letter) => ({
      reaction:reactions.get(letter.publicId),
      publicId: letter.publicId,
      title: letter.title,
      excerpt: letter.content.slice(0, 260),
      contentLength: letter.content.length,
      category: letter.category,
      visibility: letter.visibility,
      originCountry: letter.originCountry,
      countryPreference: letter.countryPreference,
      allowReplies: letter.allowReplies,
      replyCount: letter._count.replies,
      isOwn: session ? letter.authorId === session.anonymousUserId : false,
      savedPublicId: savedMap.get(letter.id) ?? null,
      createdAt: letter.createdAt.toISOString(),
    }));
  }

  async getQueueStats(session: ActiveAnonymousSession | null) {
    const blockedIds = session
      ? await this.blocksService.getExcludedUserIds(session.anonymousUserId)
      : [];

    const excludeSet = new Set(blockedIds);
    if (session) {
      excludeSet.add(session.anonymousUserId);
    }

    const pendingCount = await this.prisma.deliveryQueue.count({
      where: {
        itemType: QueueItemType.LETTER,
        status: QueueStatus.PENDING,
        ...(excludeSet.size > 0 ? { excludeUserId: { notIn: Array.from(excludeSet) } } : {}),
        letter: {
          deletedAt: null,
          moderationStatus: ModerationStatus.APPROVED,
        },
      },
    });

    return { pendingStrangerLetters: pendingCount };
  }

  async createLetter(session: ActiveAnonymousSession, dto: CreateLetterDto) {
    const titleAssessment = this.moderationService.assessText(dto.title, { rejectOnPii: true });
    const bodyAssessment = this.moderationService.assessText(dto.content);

    if (
      titleAssessment.moderationStatus === ModerationStatus.REJECTED ||
      bodyAssessment.moderationStatus === ModerationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Your letter could not be sent because it contains abusive language or unsafe content.',
      );
    }

    const isFlagged =
      titleAssessment.moderationStatus === ModerationStatus.FLAGGED ||
      bodyAssessment.moderationStatus === ModerationStatus.FLAGGED;

    const moderationStatus = isFlagged ? ModerationStatus.FLAGGED : ModerationStatus.APPROVED;
    const originCountry =
      dto.originCountry && dto.originCountry !== ''
        ? dto.originCountry
        : session.preferredRegion;
    const countryPreference = dto.countryPreference || 'ANY';

    const initialStatus = isFlagged
      ? LetterStatus.HELD_MODERATION
      : dto.visibility === LetterVisibility.PUBLIC
        ? LetterStatus.PUBLISHED
        : LetterStatus.PENDING_DELIVERY;

    const createdLetter = await this.prisma.letter.create({
      data: {
        authorId: session.anonymousUserId,
        title: titleAssessment.sanitizedText.slice(0, 140),
        content: bodyAssessment.sanitizedText,
        category: dto.category,
        visibility: dto.visibility,
        originCountry: originCountry ?? null,
        countryPreference,
        status: initialStatus,
        moderationStatus,
        allowReplies: dto.allowReplies ?? true,
      },
      select: {
        id: true,
        publicId: true,
        title: true,
        category: true,
        visibility: true,
        status: true,
        moderationStatus: true,
        originCountry: true,
        countryPreference: true,
        createdAt: true,
      },
    });

    if (isFlagged) {
      await this.moderationService.recordModerationEvent({
        targetType: ReportTargetType.LETTER,
        targetPublicId: createdLetter.publicId,
        action: ModerationAction.AUTO_FLAGGED,
        reason:
          bodyAssessment.reason ||
          titleAssessment.reason ||
          'Flagged for safety/spam review',
        riskScore: Math.max(titleAssessment.riskScore, bodyAssessment.riskScore),
      });

      return {
        publicId: createdLetter.publicId,
        status: createdLetter.status,
        deliveredImmediately: false,
        heldForReview: true,
        createdAt: createdLetter.createdAt.toISOString(),
      };
    }

    // For PRIVATE letters, immediately check for a waiting stranger or place into delivery_queue
    let deliveredImmediately = false;
    let deliveredRecipientId: number | null = null;

    if (dto.visibility === LetterVisibility.PRIVATE) {
      const blockedIds = await this.blocksService.getExcludedUserIds(session.anonymousUserId);
      const excludeIds = [session.anonymousUserId, ...blockedIds];

      const delivered = await this.prisma.$transaction(async (tx) => {
        const waitingUsers = await tx.anonymousUser.findMany({
          where: {
            id: { notIn: excludeIds },
            waitingForLetter: true,
            status: 'ACTIVE',
            deletedAt: null,
          },
          orderBy: { lastSeenAt: 'desc' },
          take: 15,
          select: {
            id: true,
            waitingLetterCategory: true,
            waitingLetterCountry: true,
            preferredRegion: true,
          },
        });

        const matchedUser = waitingUsers.find((u) => {
          const categoryMatches =
            !u.waitingLetterCategory || u.waitingLetterCategory === dto.category;
          const countryMatches =
            countryPreference === 'ANY' ||
            !u.preferredRegion ||
            u.preferredRegion === countryPreference;
          const waiterCountryMatches =
            !u.waitingLetterCountry ||
            u.waitingLetterCountry === 'ANY' ||
            !originCountry ||
            originCountry === u.waitingLetterCountry;
          return categoryMatches && countryMatches && waiterCountryMatches;
        });

        if (matchedUser) {
          const claim = await tx.anonymousUser.updateMany({
            where: { id: matchedUser.id, waitingForLetter: true },
            data: {
              waitingForLetter: false,
              waitingLetterCategory: null,
              waitingLetterCountry: null,
            },
          });

          if (claim.count > 0) {
            await tx.letterDelivery.create({
              data: {
                letterId: createdLetter.id,
                recipientUserId: matchedUser.id,
                status: DeliveryStatus.DELIVERED,
              },
            });
            await tx.letter.update({
              where: { id: createdLetter.id },
              data: { status: LetterStatus.DELIVERED },
            });
            await tx.deliveryQueue.create({
              data: {
                itemType: QueueItemType.LETTER,
                letterId: createdLetter.id,
                category: dto.category,
                countryPreference,
                excludeUserId: session.anonymousUserId,
                status: QueueStatus.MATCHED,
                matchedUserId: matchedUser.id,
                matchedAt: new Date(),
              },
            });
            return matchedUser.id;
          }
        }

        await tx.deliveryQueue.create({
          data: {
            itemType: QueueItemType.LETTER,
            letterId: createdLetter.id,
            category: dto.category,
            countryPreference,
            excludeUserId: session.anonymousUserId,
            status: QueueStatus.PENDING,
          },
        });
        return null;
      });

      if (delivered !== null) {
        deliveredImmediately = true;
        deliveredRecipientId = delivered;
      }
    }

    if (deliveredRecipientId !== null) {
      await this.notificationsService.notifyUser({
        recipientId: deliveredRecipientId,
        type: NotificationType.LETTER_RECEIVED,
        title: 'A new letter arrived for you',
        body: `"${createdLetter.title}" is waiting in your anonymous mailbox.`,
        actionPath: `/letters/${createdLetter.publicId}`,
        referencePublicId: createdLetter.publicId,
      });
    }

    return {
      publicId: createdLetter.publicId,
      status: deliveredImmediately ? LetterStatus.DELIVERED : createdLetter.status,
      deliveredImmediately,
      heldForReview: false,
      createdAt: createdLetter.createdAt.toISOString(),
    };
  }

  async receiveLetterFromQueue(session: ActiveAnonymousSession, dto: ReceiveLetterDto) {
    const userId = session.anonymousUserId;
    const blockedIds = await this.blocksService.getExcludedUserIds(userId);
    const excludeIds = new Set<number>([userId, ...blockedIds]);

    const result = await this.prisma.$transaction(async (tx) => {
      const candidates = await tx.deliveryQueue.findMany({
        where: {
          itemType: QueueItemType.LETTER,
          status: QueueStatus.PENDING,
          excludeUserId: { notIn: Array.from(excludeIds) },
          ...(dto.category ? { category: dto.category } : {}),
          letter: {
            deletedAt: null,
            moderationStatus: ModerationStatus.APPROVED,
            deliveries: { none: { recipientUserId: userId } },
            ...(dto.countryPreference && dto.countryPreference !== 'ANY'
              ? {
                  OR: [
                    { originCountry: dto.countryPreference },
                    { countryPreference: 'ANY' },
                  ],
                }
              : {}),
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 10,
        include: {
          letter: {
            select: {
              id: true,
              publicId: true,
              authorId: true,
              title: true,
              content: true,
              category: true,
              originCountry: true,
              createdAt: true,
            },
          },
        },
      });

      for (const candidate of candidates) {
        if (!candidate.letter) {
          continue;
        }
        const claimed = await tx.deliveryQueue.updateMany({
          where: { id: candidate.id, status: QueueStatus.PENDING },
          data: {
            status: QueueStatus.MATCHED,
            matchedUserId: userId,
            matchedAt: new Date(),
            attempts: { increment: 1 },
          },
        });

        if (claimed.count === 0) {
          continue;
        }

        await tx.letterDelivery.create({
          data: {
            letterId: candidate.letter.id,
            recipientUserId: userId,
            status: DeliveryStatus.READ,
            openedAt: new Date(),
          },
        });

        await tx.letter.update({
          where: { id: candidate.letter.id },
          data: { status: LetterStatus.DELIVERED },
        });

        await tx.anonymousUser.update({
          where: { id: userId },
          data: {
            waitingForLetter: false,
            waitingLetterCategory: null,
            waitingLetterCountry: null,
          },
        });

        return candidate.letter;
      }

      if (dto.waitIfEmpty !== false) {
        await tx.anonymousUser.update({
          where: { id: userId },
          data: {
            waitingForLetter: true,
            waitingLetterCategory: dto.category ?? null,
            waitingLetterCountry: dto.countryPreference ?? null,
          },
        });
      }

      return null;
    });

    if (!result) {
      return {
        matched: false,
        queuedWaiting: dto.waitIfEmpty !== false,
        letter: null,
      };
    }

    await this.notificationsService.notifyUser({
      recipientId: userId,
      type: NotificationType.LETTER_RECEIVED,
      title: 'You opened a letter from a stranger',
      body: `"${result.title}" has been placed in your inbox.`,
      actionPath: `/letters/${result.publicId}`,
      referencePublicId: result.publicId,
    });

    return {
      matched: true,
      queuedWaiting: false,
      letter: {
        publicId: result.publicId,
        title: result.title,
        content: result.content,
        category: result.category,
        originCountry: result.originCountry,
        createdAt: result.createdAt.toISOString(),
      },
    };
  }

  async getLetterDetail(session: ActiveAnonymousSession | null, publicId: string) {
    const letter = await this.prisma.letter.findUnique({
      where: { publicId },
      include: {
        deliveries: session
          ? {
              where: { recipientUserId: session.anonymousUserId },
              select: { id: true, status: true, openedAt: true },
            }
          : false,
      },
    });

    if (!letter || letter.deletedAt) {
      throw new NotFoundException('Letter not found.');
    }

    const userId = session?.anonymousUserId ?? null;
    const isAuthor = userId !== null && letter.authorId === userId;
    const userDeliveries = Array.isArray(letter.deliveries) ? letter.deliveries : [];
    const hasDelivery = userDeliveries.length > 0;

    if (
      letter.moderationStatus !== ModerationStatus.APPROVED &&
      !isAuthor
    ) {
      throw new NotFoundException('Letter not found.');
    }

    if (
      letter.visibility === LetterVisibility.PRIVATE &&
      !isAuthor &&
      !hasDelivery
    ) {
      throw new ForbiddenException('You do not have permission to read this private letter.');
    }

    if (userId !== null && !isAuthor) {
      const blocked = await this.blocksService.isBlockedPair(userId, letter.authorId);
      if (blocked) {
        throw new ForbiddenException('This content is unavailable due to an active safety block.');
      }
    }

    // Mark delivery opened if reader views their delivered private letter
    if (hasDelivery && !userDeliveries[0].openedAt) {
      await this.prisma.letterDelivery.update({
        where: { id: userDeliveries[0].id },
        data: {
          status: DeliveryStatus.READ,
          openedAt: new Date(),
        },
      });
    }

    const blockedIds = userId ? await this.blocksService.getExcludedUserIds(userId) : [];

    // Reply visibility:
    // For PUBLIC letters: all approved replies (excluding blocked users).
    // For PRIVATE letters: only replies authored by or addressed to the current user.
    const replies = await this.prisma.letterReply.findMany({
      where: {
        letterId: letter.id,
        deletedAt: null,
        moderationStatus: ModerationStatus.APPROVED,
        ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
        ...(letter.visibility === LetterVisibility.PRIVATE && userId !== null
          ? {
              OR: [{ authorId: userId }, { recipientUserId: userId }],
            }
          : {}),
      },
      orderBy: { createdAt: 'asc' },
      select: {
        publicId: true,
        authorId: true,
        content: true,
        createdAt: true,
      },
    });

    let savedPublicId: string | null = null;
    if (userId !== null) {
      const saved = await this.prisma.savedItem.findFirst({
        where: {
          anonymousUserId: userId,
          itemType: SavedItemType.LETTER,
          letterId: letter.id,
        },
        select: { publicId: true },
      });
      savedPublicId = saved?.publicId ?? null;
    }

    return {
      publicId: letter.publicId,
      title: letter.title,
      content: letter.content,
      category: letter.category,
      visibility: letter.visibility,
      status: letter.status,
      moderationStatus: letter.moderationStatus,
      originCountry: letter.originCountry,
      countryPreference: letter.countryPreference,
      allowReplies: letter.allowReplies,
      isOwn: isAuthor,
      isDeliveredToMe: hasDelivery,
      savedPublicId,
      createdAt: letter.createdAt.toISOString(),
      replies: replies.map((r) => ({
        publicId: r.publicId,
        content: r.content,
        isOwn: userId !== null && r.authorId === userId,
        isFromLetterAuthor: r.authorId === letter.authorId,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async replyToLetter(
    session: ActiveAnonymousSession,
    letterPublicId: string,
    dto: ReplyLetterDto,
  ) {
    const letter = await this.prisma.letter.findUnique({
      where: { publicId: letterPublicId },
      include: {
        deliveries: {
          select: { recipientUserId: true },
          take: 5,
        },
      },
    });

    if (!letter || letter.deletedAt || letter.moderationStatus !== ModerationStatus.APPROVED) {
      throw new NotFoundException('Letter not found.');
    }
    if (!letter.allowReplies) {
      throw new ForbiddenException('The writer did not enable replies on this letter.');
    }

    const userId = session.anonymousUserId;
    const isAuthor = letter.authorId === userId;
    const hasDelivery = letter.deliveries.some((d) => d.recipientUserId === userId);

    if (letter.visibility === LetterVisibility.PRIVATE && !isAuthor && !hasDelivery) {
      throw new ForbiddenException('You cannot reply to a private letter not delivered to you.');
    }

    let recipientUserId = letter.authorId;
    let parentReplyId: number | null = null;

    if (dto.parentReplyPublicId) {
      const parent = await this.prisma.letterReply.findUnique({
        where: { publicId: dto.parentReplyPublicId },
        select: { id: true, letterId: true, authorId: true, deletedAt: true },
      });
      if (!parent || parent.deletedAt || parent.letterId !== letter.id) {
        throw new NotFoundException('Target reply not found on this letter.');
      }
      parentReplyId = parent.id;
      recipientUserId = parent.authorId === userId ? letter.authorId : parent.authorId;
    } else if (isAuthor) {
      // Author replying without specifying parentReply -> pick latest reply author or private delivery recipient
      const lastReply = await this.prisma.letterReply.findFirst({
        where: { letterId: letter.id, authorId: { not: userId }, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        select: { authorId: true },
      });
      if (lastReply) {
        recipientUserId = lastReply.authorId;
      } else if (letter.deliveries.length > 0) {
        recipientUserId = letter.deliveries[0].recipientUserId;
      } else {
        throw new BadRequestException('No stranger reply or delivery exists yet to reply to.');
      }
    }

    if (recipientUserId === userId) {
      throw new BadRequestException('Cannot reply to yourself.');
    }

    const isBlocked = await this.blocksService.isBlockedPair(userId, recipientUserId);
    if (isBlocked) {
      throw new ForbiddenException('Cannot reply because a block exists between participants.');
    }

    const assessment = this.moderationService.assessText(dto.content);
    if (assessment.moderationStatus === ModerationStatus.REJECTED) {
      throw new BadRequestException(
        'Your reply could not be sent because it contains abusive or unsafe wording.',
      );
    }

    const reply = await this.prisma.letterReply.create({
      data: {
        letterId: letter.id,
        authorId: userId,
        recipientUserId,
        parentReplyId,
        content: assessment.sanitizedText,
        moderationStatus: assessment.moderationStatus,
      },
      select: {
        publicId: true,
        content: true,
        moderationStatus: true,
        createdAt: true,
      },
    });

    if (assessment.moderationStatus === ModerationStatus.APPROVED) {
      await this.notificationsService.notifyUser({
        recipientId: recipientUserId,
        type: NotificationType.LETTER_REPLY_RECEIVED,
        title: 'Someone replied to a letter',
        body: `A stranger responded to "${letter.title}".`,
        actionPath: `/letters/${letter.publicId}`,
        referencePublicId: letter.publicId,
      });
    } else {
      await this.moderationService.recordModerationEvent({
        targetType: ReportTargetType.LETTER_REPLY,
        targetPublicId: reply.publicId,
        action: ModerationAction.AUTO_FLAGGED,
        reason: assessment.reason || 'Reply flagged for review',
        riskScore: assessment.riskScore,
      });
    }

    return {
      publicId: reply.publicId,
      content: reply.content,
      isOwn: true,
      isFromLetterAuthor: isAuthor,
      heldForReview: reply.moderationStatus !== ModerationStatus.APPROVED,
      createdAt: reply.createdAt.toISOString(),
    };
  }
}
