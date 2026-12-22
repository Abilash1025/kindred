import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  KindnessCategory,
  KindnessMessageStatus,
  KindnessRequestStatus,
  ModerationAction,
  ModerationStatus,
  NotificationType,
  QueueItemType,
  QueueStatus,
  ReportTargetType,
} from '@prisma/client';
import { reactionsFor } from '../perspectives/reactions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModerationService } from '../moderation/moderation.service.js';
import { BlocksService } from '../blocks/blocks.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type {
  AppreciateKindnessDto,
  GiveKindnessDto,
  RequestKindnessDto,
} from './dto/kindness.dto.js';

const DAILY_WRITING_PROMPTS: readonly string[] = [
  'Write one honest sentence you wish a stranger had told you during a difficult week.',
  'Share a small reassurance for someone staring at a quiet ceiling tonight.',
  'Offer a word of steady encouragement to someone waiting on news they cannot control.',
  'Remind someone today why taking life one ordinary hour at a time is more than enough.',
  'Celebrate a quiet milestone someone might feel too shy to share out loud.',
];

@Injectable()
export class KindnessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
    private readonly blocksService: BlocksService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private getDailyWritingPrompt(): string {
    const dayIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % DAILY_WRITING_PROMPTS.length;
    return DAILY_WRITING_PROMPTS[dayIndex];
  }

  async getSummary(session: ActiveAnonymousSession | null) {
    const blockedIds = session
      ? await this.blocksService.getExcludedUserIds(session.anonymousUserId)
      : [];
    const excludeSet = new Set(blockedIds);
    if (session) {
      excludeSet.add(session.anonymousUserId);
    }
    const excludeArr = Array.from(excludeSet);

    const [openRequests, queuedMessagesCount] = await Promise.all([
      this.prisma.kindnessRequest.findMany({
        where: {
          status: KindnessRequestStatus.OPEN,
          moderationStatus: ModerationStatus.APPROVED,
          deletedAt: null,
          ...(excludeArr.length > 0 ? { requesterId: { notIn: excludeArr } } : {}),
        },
        orderBy: { createdAt: 'asc' },
        take: 50,
        select: {
          publicId: true,
          category: true,
          promptNote: true,
          createdAt: true,
        },
      }),
      this.prisma.deliveryQueue.count({
        where: {
          itemType: QueueItemType.KINDNESS_MESSAGE,
          status: QueueStatus.PENDING,
          ...(excludeArr.length > 0 ? { excludeUserId: { notIn: excludeArr } } : {}),
          kindnessMessage: {
            deletedAt: null,
            moderationStatus: ModerationStatus.APPROVED,
          },
        },
      }),
    ]);

    const reactions=await reactionsFor(this.prisma,'request',openRequests,session?.anonymousUserId);
    return {
      dailyPrompt: this.getDailyWritingPrompt(),
      openRequestsCount: openRequests.length,
      queuedMessagesCount,
      openRequests: openRequests.map((req) => ({
        reaction:reactions.get(req.publicId),
        publicId: req.publicId,
        category: req.category,
        promptNote: req.promptNote,
        createdAt: req.createdAt.toISOString(),
      })),
    };
  }

  async requestKindness(session: ActiveAnonymousSession, dto: RequestKindnessDto) {
    let sanitizedNote: string | null = null;
    if (dto.promptNote && dto.promptNote.trim().length > 0) {
      const noteAssessment = this.moderationService.assessText(dto.promptNote, {
        rejectOnPii: true,
      });
      if (noteAssessment.moderationStatus === ModerationStatus.REJECTED) {
        throw new BadRequestException(
          'Your kindness request note could not be accepted due to unsafe content.',
        );
      }
      if (noteAssessment.moderationStatus === ModerationStatus.FLAGGED) {
        throw new BadRequestException(
          'Please avoid including links, contact details, or promotional phrases in your request.',
        );
      }
      sanitizedNote = noteAssessment.sanitizedText.slice(0, 400);
    }

    const userId = session.anonymousUserId;
    const blockedIds = await this.blocksService.getExcludedUserIds(userId);
    const excludeIds = Array.from(new Set([userId, ...blockedIds]));

    const outcome = await this.prisma.$transaction(async (tx) => {
      const categoryFilter =
        dto.category === KindnessCategory.SURPRISE_ME
          ? undefined
          : {
              in: [
                dto.category,
                KindnessCategory.GENERAL_ENCOURAGEMENT,
                KindnessCategory.SURPRISE_ME,
              ],
            };

      const candidates = await tx.deliveryQueue.findMany({
        where: {
          itemType: QueueItemType.KINDNESS_MESSAGE,
          status: QueueStatus.PENDING,
          excludeUserId: { notIn: excludeIds },
          kindnessMessage: {
            deletedAt: null,
            moderationStatus: ModerationStatus.APPROVED,
            ...(categoryFilter ? { category: categoryFilter } : {}),
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 10,
        include: {
          kindnessMessage: true,
        },
      });

      // Prefer exact category match first when available
      const sorted = [...candidates].sort((a, b) => {
        const aExact = a.kindnessMessage?.category === dto.category ? 0 : 1;
        const bExact = b.kindnessMessage?.category === dto.category ? 0 : 1;
        return aExact - bExact;
      });

      for (const candidate of sorted) {
        if (!candidate.kindnessMessage) {
          continue;
        }
        const claim = await tx.deliveryQueue.updateMany({
          where: { id: candidate.id, status: QueueStatus.PENDING },
          data: {
            status: QueueStatus.MATCHED,
            matchedUserId: userId,
            matchedAt: new Date(),
            attempts: { increment: 1 },
          },
        });
        if (claim.count === 0) {
          continue;
        }

        const request = await tx.kindnessRequest.create({
          data: {
            requesterId: userId,
            category: dto.category,
            promptNote: sanitizedNote,
            status: KindnessRequestStatus.MATCHED,
          },
          select: { publicId: true, status: true, createdAt: true },
        });

        const deliveredMsg = await tx.kindnessMessage.update({
          where: { id: candidate.kindnessMessage.id },
          data: {
            recipientId: userId,
            kindnessRequestId: request.publicId ? undefined : null,
            status: KindnessMessageStatus.DELIVERED,
            deliveredAt: new Date(),
          },
          select: {
            id: true,
            publicId: true,
            category: true,
            content: true,
            deliveredAt: true,
            createdAt: true,
          },
        });

        const reqRow = await tx.kindnessRequest.findUnique({
          where: { publicId: request.publicId },
          select: { id: true },
        });
        if (reqRow) {
          await tx.kindnessMessage.update({
            where: { id: deliveredMsg.id },
            data: { kindnessRequestId: reqRow.id },
          });
        }

        return {
          matched: true,
          request,
          deliveredMessage: deliveredMsg,
        };
      }

      const openRequest = await tx.kindnessRequest.create({
        data: {
          requesterId: userId,
          category: dto.category,
          promptNote: sanitizedNote,
          status: KindnessRequestStatus.OPEN,
        },
        select: {
          publicId: true,
          category: true,
          promptNote: true,
          status: true,
          createdAt: true,
        },
      });

      return {
        matched: false,
        request: openRequest,
        deliveredMessage: null,
      };
    });

    if (outcome.matched && outcome.deliveredMessage) {
      await this.notificationsService.notifyUser({
        recipientId: userId,
        type: NotificationType.KINDNESS_RECEIVED,
        title: 'A stranger left kindness for you',
        body: 'Someone’s encouraging note was matched to your request.',
        actionPath: '/inbox',
        referencePublicId: outcome.deliveredMessage.publicId,
      });

      return {
        matched: true,
        requestPublicId: outcome.request.publicId,
        message: {
          publicId: outcome.deliveredMessage.publicId,
          category: outcome.deliveredMessage.category,
          content: outcome.deliveredMessage.content,
          deliveredAt: outcome.deliveredMessage.deliveredAt?.toISOString() ?? null,
          createdAt: outcome.deliveredMessage.createdAt.toISOString(),
        },
      };
    }

    return {
      matched: false,
      requestPublicId: outcome.request.publicId,
      status: outcome.request.status,
      message: null,
    };
  }

  async giveKindness(session: ActiveAnonymousSession, dto: GiveKindnessDto) {
    const assessment = this.moderationService.assessText(dto.content, { rejectOnPii: true });
    if (assessment.moderationStatus === ModerationStatus.REJECTED) {
      throw new BadRequestException(
        'Your kindness message could not be sent due to unsafe language.',
      );
    }

    const userId = session.anonymousUserId;
    const isFlagged = assessment.moderationStatus === ModerationStatus.FLAGGED;

    if (isFlagged) {
      const flagged = await this.prisma.kindnessMessage.create({
        data: {
          senderId: userId,
          category: dto.category,
          content: assessment.sanitizedText,
          status: KindnessMessageStatus.QUEUED,
          moderationStatus: ModerationStatus.FLAGGED,
        },
        select: { publicId: true, createdAt: true },
      });

      await this.moderationService.recordModerationEvent({
        targetType: ReportTargetType.KINDNESS_MESSAGE,
        targetPublicId: flagged.publicId,
        action: ModerationAction.AUTO_FLAGGED,
        reason: assessment.reason || 'Kindness message held for moderation',
        riskScore: assessment.riskScore,
      });

      return {
        publicId: flagged.publicId,
        deliveredImmediately: false,
        heldForReview: true,
        createdAt: flagged.createdAt.toISOString(),
      };
    }

    const blockedIds = await this.blocksService.getExcludedUserIds(userId);
    const excludeIds = Array.from(new Set([userId, ...blockedIds]));

    const outcome = await this.prisma.$transaction(async (tx) => {
      let targetRequest: { id: number; requesterId: number; category: KindnessCategory } | null =
        null;

      if (dto.requestPublicId) {
        const specific = await tx.kindnessRequest.findUnique({
          where: { publicId: dto.requestPublicId },
          select: {
            id: true,
            requesterId: true,
            category: true,
            status: true,
            deletedAt: true,
            moderationStatus: true,
          },
        });
        if (
          specific &&
          !specific.deletedAt &&
          specific.moderationStatus === ModerationStatus.APPROVED &&
          specific.status === KindnessRequestStatus.OPEN &&
          !excludeIds.includes(specific.requesterId)
        ) {
          const claimed = await tx.kindnessRequest.updateMany({
            where: { id: specific.id, status: KindnessRequestStatus.OPEN },
            data: { status: KindnessRequestStatus.MATCHED },
          });
          if (claimed.count > 0) {
            targetRequest = specific;
          }
        }
      } else {
        const candidates = await tx.kindnessRequest.findMany({
          where: {
            status: KindnessRequestStatus.OPEN,
            deletedAt: null,
            moderationStatus: ModerationStatus.APPROVED,
            requesterId: { notIn: excludeIds },
            ...(dto.category === KindnessCategory.GENERAL_ENCOURAGEMENT ||
            dto.category === KindnessCategory.SURPRISE_ME
              ? {}
              : {
                  category: {
                    in: [dto.category, KindnessCategory.SURPRISE_ME, KindnessCategory.GENERAL_ENCOURAGEMENT],
                  },
                }),
          },
          orderBy: { createdAt: 'asc' },
          take: 10,
          select: { id: true, requesterId: true, category: true },
        });

        candidates.sort((a, b) => {
          const aExact = a.category === dto.category ? 0 : 1;
          const bExact = b.category === dto.category ? 0 : 1;
          return aExact - bExact;
        });

        for (const req of candidates) {
          const claimed = await tx.kindnessRequest.updateMany({
            where: { id: req.id, status: KindnessRequestStatus.OPEN },
            data: { status: KindnessRequestStatus.MATCHED },
          });
          if (claimed.count > 0) {
            targetRequest = req;
            break;
          }
        }
      }

      if (targetRequest) {
        const delivered = await tx.kindnessMessage.create({
          data: {
            senderId: userId,
            recipientId: targetRequest.requesterId,
            kindnessRequestId: targetRequest.id,
            category: dto.category,
            content: assessment.sanitizedText,
            status: KindnessMessageStatus.DELIVERED,
            deliveredAt: new Date(),
            moderationStatus: ModerationStatus.APPROVED,
          },
          select: { id: true, publicId: true, createdAt: true },
        });

        await tx.deliveryQueue.create({
          data: {
            itemType: QueueItemType.KINDNESS_MESSAGE,
            kindnessMessageId: delivered.id,
            category: dto.category,
            excludeUserId: userId,
            status: QueueStatus.MATCHED,
            matchedUserId: targetRequest.requesterId,
            matchedAt: new Date(),
          },
        });

        return {
          deliveredImmediately: true,
          recipientId: targetRequest.requesterId,
          message: delivered,
        };
      }

      const queued = await tx.kindnessMessage.create({
        data: {
          senderId: userId,
          category: dto.category,
          content: assessment.sanitizedText,
          status: KindnessMessageStatus.QUEUED,
          moderationStatus: ModerationStatus.APPROVED,
        },
        select: { id: true, publicId: true, createdAt: true },
      });

      await tx.deliveryQueue.create({
        data: {
          itemType: QueueItemType.KINDNESS_MESSAGE,
          kindnessMessageId: queued.id,
          category: dto.category,
          excludeUserId: userId,
          status: QueueStatus.PENDING,
        },
      });

      return {
        deliveredImmediately: false,
        recipientId: null,
        message: queued,
      };
    });

    if (outcome.deliveredImmediately && outcome.recipientId !== null) {
      await this.notificationsService.notifyUser({
        recipientId: outcome.recipientId,
        type: NotificationType.KINDNESS_RECEIVED,
        title: 'Someone sent you kindness',
        body: 'A thoughtful message from a stranger just arrived in your inbox.',
        actionPath: '/inbox',
        referencePublicId: outcome.message.publicId,
      });
    }

    return {
      publicId: outcome.message.publicId,
      deliveredImmediately: outcome.deliveredImmediately,
      heldForReview: false,
      createdAt: outcome.message.createdAt.toISOString(),
    };
  }

  async appreciateKindness(
    session: ActiveAnonymousSession,
    messagePublicId: string,
    dto: AppreciateKindnessDto,
  ) {
    const message = await this.prisma.kindnessMessage.findUnique({
      where: { publicId: messagePublicId },
      select: {
        id: true,
        publicId: true,
        senderId: true,
        recipientId: true,
        appreciationType: true,
        deletedAt: true,
      },
    });

    if (!message || message.deletedAt) {
      throw new NotFoundException('Kindness message not found.');
    }
    if (message.recipientId !== session.anonymousUserId) {
      throw new ForbiddenException('Only the recipient of this kindness note can appreciate it.');
    }
    if (message.appreciationType) {
      return {
        publicId: message.publicId,
        appreciationType: message.appreciationType,
        alreadyAppreciated: true,
      };
    }

    const updated = await this.prisma.kindnessMessage.update({
      where: { id: message.id },
      data: {
        appreciationType: dto.appreciationType,
        appreciatedAt: new Date(),
        status: KindnessMessageStatus.APPRECIATED,
      },
      select: {
        publicId: true,
        appreciationType: true,
        appreciatedAt: true,
      },
    });

    const appreciationLabelMap: Record<typeof dto.appreciationType, string> = {
      MADE_ME_SMILE: 'This made me smile.',
      NEEDED_THIS_TODAY: 'I needed this today.',
      THANK_YOU_STRANGER: 'Thank you, stranger.',
      APPRECIATE_YOUR_WORDS: 'I appreciate your words.',
    };

    await this.notificationsService.notifyUser({
      recipientId: message.senderId,
      type: NotificationType.KINDNESS_APPRECIATED,
      title: 'Your kindness touched someone',
      body: `They responded: "${appreciationLabelMap[dto.appreciationType]}"`,
      actionPath: '/inbox',
      referencePublicId: updated.publicId,
    });

    return {
      publicId: updated.publicId,
      appreciationType: updated.appreciationType,
      appreciatedAt: updated.appreciatedAt?.toISOString() ?? null,
      alreadyAppreciated: false,
    };
  }
}
