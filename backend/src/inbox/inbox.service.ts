import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LetterVisibility,
  ModerationStatus,
  SavedItemType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsGateway } from '../notifications/notifications.gateway.js';
import { BlocksService } from '../blocks/blocks.service.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type { SaveItemDto } from './dto/saved-item.dto.js';

@Injectable()
export class InboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
    private readonly blocksService: BlocksService,
  ) {}

  async getInboxOverview(session: ActiveAnonymousSession) {
    const userId = session.anonymousUserId;
    const blockedIds = await this.blocksService.getExcludedUserIds(userId);
    const blockedFilter = blockedIds.length > 0 ? { notIn: blockedIds } : undefined;

    const [
      notifications,
      unreadCount,
      deliveries,
      sentLetters,
      receivedKindness,
      sentKindness,
      openKindnessRequests,
    ] = await Promise.all([
      this.prisma.inboxNotification.findMany({
        where: { recipientId: userId },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: {
          publicId: true,
          type: true,
          title: true,
          body: true,
          actionPath: true,
          referencePublicId: true,
          isRead: true,
          readAt: true,
          createdAt: true,
        },
      }),
      this.prisma.inboxNotification.count({
        where: { recipientId: userId, isRead: false },
      }),
      this.prisma.letterDelivery.findMany({
        where: {
          recipientUserId: userId,
          letter: {
            deletedAt: null,
            moderationStatus: ModerationStatus.APPROVED,
            ...(blockedFilter ? { authorId: blockedFilter } : {}),
          },
        },
        orderBy: { deliveredAt: 'desc' },
        take: 30,
        select: {
          publicId: true,
          status: true,
          deliveredAt: true,
          openedAt: true,
          letter: {
            select: {
              publicId: true,
              title: true,
              content: true,
              category: true,
              originCountry: true,
              createdAt: true,
              _count: { select: { replies: true } },
            },
          },
        },
      }),
      this.prisma.letter.findMany({
        where: {
          authorId: userId,
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          publicId: true,
          title: true,
          category: true,
          visibility: true,
          status: true,
          countryPreference: true,
          originCountry: true,
          createdAt: true,
          _count: { select: { replies: true, deliveries: true } },
        },
      }),
      this.prisma.kindnessMessage.findMany({
        where: {
          recipientId: userId,
          deletedAt: null,
          moderationStatus: ModerationStatus.APPROVED,
          ...(blockedFilter ? { senderId: blockedFilter } : {}),
        },
        orderBy: { deliveredAt: 'desc' },
        take: 30,
        select: {
          publicId: true,
          category: true,
          content: true,
          status: true,
          appreciationType: true,
          appreciatedAt: true,
          deliveredAt: true,
          createdAt: true,
        },
      }),
      this.prisma.kindnessMessage.findMany({
        where: {
          senderId: userId,
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          publicId: true,
          category: true,
          content: true,
          status: true,
          appreciationType: true,
          appreciatedAt: true,
          deliveredAt: true,
          createdAt: true,
        },
      }),
      this.prisma.kindnessRequest.findMany({
        where: {
          requesterId: userId,
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: {
          publicId: true,
          category: true,
          promptNote: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      unreadCount,
      notifications: notifications.map((n) => ({
        publicId: n.publicId,
        type: n.type,
        title: n.title,
        body: n.body,
        actionPath: n.actionPath,
        referencePublicId: n.referencePublicId,
        isRead: n.isRead,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
      })),
      receivedLetters: deliveries.map((d) => ({
        deliveryPublicId: d.publicId,
        deliveryStatus: d.status,
        deliveredAt: d.deliveredAt.toISOString(),
        openedAt: d.openedAt?.toISOString() ?? null,
        letterPublicId: d.letter.publicId,
        title: d.letter.title,
        excerpt: d.letter.content.slice(0, 180),
        category: d.letter.category,
        originCountry: d.letter.originCountry,
        replyCount: d.letter._count.replies,
        createdAt: d.letter.createdAt.toISOString(),
      })),
      sentLetters: sentLetters.map((l) => ({
        publicId: l.publicId,
        title: l.title,
        category: l.category,
        visibility: l.visibility,
        status: l.status,
        countryPreference: l.countryPreference,
        originCountry: l.originCountry,
        replyCount: l._count.replies,
        deliveryCount: l._count.deliveries,
        createdAt: l.createdAt.toISOString(),
      })),
      receivedKindness: receivedKindness.map((k) => ({
        publicId: k.publicId,
        category: k.category,
        content: k.content,
        status: k.status,
        appreciationType: k.appreciationType,
        appreciatedAt: k.appreciatedAt?.toISOString() ?? null,
        deliveredAt: k.deliveredAt?.toISOString() ?? null,
        createdAt: k.createdAt.toISOString(),
      })),
      sentKindness: sentKindness.map((k) => ({
        publicId: k.publicId,
        category: k.category,
        excerpt: k.content.slice(0, 160),
        status: k.status,
        appreciationType: k.appreciationType,
        appreciatedAt: k.appreciatedAt?.toISOString() ?? null,
        deliveredAt: k.deliveredAt?.toISOString() ?? null,
        createdAt: k.createdAt.toISOString(),
      })),
      kindnessRequests: openKindnessRequests.map((r) => ({
        publicId: r.publicId,
        category: r.category,
        promptNote: r.promptNote,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async markNotificationRead(session: ActiveAnonymousSession, notificationPublicId: string) {
    const now = new Date();
    const updated = await this.prisma.inboxNotification.updateMany({
      where: {
        publicId: notificationPublicId,
        recipientId: session.anonymousUserId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });

    if (updated.count === 0) {
      const exists = await this.prisma.inboxNotification.findFirst({
        where: {
          publicId: notificationPublicId,
          recipientId: session.anonymousUserId,
        },
        select: { id: true },
      });
      if (!exists) {
        throw new NotFoundException('Notification not found.');
      }
    }

    const unreadCount = await this.prisma.inboxNotification.count({
      where: { recipientId: session.anonymousUserId, isRead: false },
    });
    this.gateway.emitUnreadCount(session.anonymousUserId, unreadCount);

    return { unreadCount };
  }

  async markAllNotificationsRead(session: ActiveAnonymousSession) {
    await this.prisma.inboxNotification.updateMany({
      where: {
        recipientId: session.anonymousUserId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    this.gateway.emitUnreadCount(session.anonymousUserId, 0);
    return { unreadCount: 0 };
  }

  async listSavedItems(session: ActiveAnonymousSession) {
    const userId = session.anonymousUserId;
    const blockedIds = await this.blocksService.getExcludedUserIds(userId);
    const blockedSet = new Set(blockedIds);

    const items = await this.prisma.savedItem.findMany({
      where: { anonymousUserId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        letter: {
          select: {
            publicId: true,
            authorId: true,
            title: true,
            content: true,
            category: true,
            originCountry: true,
            visibility: true,
            deletedAt: true,
            moderationStatus: true,
            createdAt: true,
          },
        },
        question: {
          select: {
            publicId: true,
            authorId: true,
            title: true,
            context: true,
            category: true,
            originCountry: true,
            deletedAt: true,
            moderationStatus: true,
            createdAt: true,
            _count: { select: { answers: true } },
          },
        },
        kindnessMessage: {
          select: {
            publicId: true,
            senderId: true,
            category: true,
            content: true,
            appreciationType: true,
            deletedAt: true,
            moderationStatus: true,
            createdAt: true,
          },
        },
      },
    });

    const letters: Array<Record<string, unknown>> = [];
    const questions: Array<Record<string, unknown>> = [];
    const kindness: Array<Record<string, unknown>> = [];

    for (const item of items) {
      switch (item.itemType) {
        case SavedItemType.LETTER: {
          if (
            item.letter &&
            !item.letter.deletedAt &&
            item.letter.moderationStatus === ModerationStatus.APPROVED &&
            !blockedSet.has(item.letter.authorId)
          ) {
            letters.push({
              savedPublicId: item.publicId,
              savedAt: item.createdAt.toISOString(),
              publicId: item.letter.publicId,
              title: item.letter.title,
              excerpt: item.letter.content.slice(0, 220),
              category: item.letter.category,
              originCountry: item.letter.originCountry,
              visibility: item.letter.visibility,
              createdAt: item.letter.createdAt.toISOString(),
            });
          }
          break;
        }
        case SavedItemType.PERSPECTIVE_QUESTION: {
          if (
            item.question &&
            !item.question.deletedAt &&
            item.question.moderationStatus === ModerationStatus.APPROVED &&
            !blockedSet.has(item.question.authorId)
          ) {
            questions.push({
              savedPublicId: item.publicId,
              savedAt: item.createdAt.toISOString(),
              publicId: item.question.publicId,
              title: item.question.title,
              context: item.question.context,
              category: item.question.category,
              originCountry: item.question.originCountry,
              answerCount: item.question._count.answers,
              createdAt: item.question.createdAt.toISOString(),
            });
          }
          break;
        }
        case SavedItemType.KINDNESS_MESSAGE: {
          if (
            item.kindnessMessage &&
            !item.kindnessMessage.deletedAt &&
            item.kindnessMessage.moderationStatus === ModerationStatus.APPROVED &&
            !blockedSet.has(item.kindnessMessage.senderId)
          ) {
            kindness.push({
              savedPublicId: item.publicId,
              savedAt: item.createdAt.toISOString(),
              publicId: item.kindnessMessage.publicId,
              category: item.kindnessMessage.category,
              content: item.kindnessMessage.content,
              appreciationType: item.kindnessMessage.appreciationType,
              createdAt: item.kindnessMessage.createdAt.toISOString(),
            });
          }
          break;
        }
        default: {
          const _exhaustive: never = item.itemType;
          throw new BadRequestException(`Unsupported saved item type: ${String(_exhaustive)}`);
        }
      }
    }

    return { letters, questions, kindness };
  }

  async saveItem(session: ActiveAnonymousSession, dto: SaveItemDto) {
    const userId = session.anonymousUserId;

    switch (dto.itemType) {
      case SavedItemType.LETTER: {
        const letter = await this.prisma.letter.findUnique({
          where: { publicId: dto.targetPublicId },
          include: {
            deliveries: {
              where: { recipientUserId: userId },
              select: { id: true },
            },
          },
        });
        if (!letter || letter.deletedAt || letter.moderationStatus !== ModerationStatus.APPROVED) {
          throw new NotFoundException('Letter not found.');
        }
        const canAccess =
          letter.visibility === LetterVisibility.PUBLIC ||
          letter.authorId === userId ||
          letter.deliveries.length > 0;
        if (!canAccess) {
          throw new ForbiddenException('You do not have access to save this private letter.');
        }

        const existing = await this.prisma.savedItem.findFirst({
          where: { anonymousUserId: userId, itemType: SavedItemType.LETTER, letterId: letter.id },
        });
        if (existing) {
          return { savedPublicId: existing.publicId, saved: true };
        }
        const created = await this.prisma.savedItem.create({
          data: {
            anonymousUserId: userId,
            itemType: SavedItemType.LETTER,
            letterId: letter.id,
          },
          select: { publicId: true },
        });
        return { savedPublicId: created.publicId, saved: true };
      }

      case SavedItemType.PERSPECTIVE_QUESTION: {
        const question = await this.prisma.perspectiveQuestion.findUnique({
          where: { publicId: dto.targetPublicId },
          select: { id: true, deletedAt: true, moderationStatus: true },
        });
        if (
          !question ||
          question.deletedAt ||
          question.moderationStatus !== ModerationStatus.APPROVED
        ) {
          throw new NotFoundException('Question not found.');
        }
        const existing = await this.prisma.savedItem.findFirst({
          where: {
            anonymousUserId: userId,
            itemType: SavedItemType.PERSPECTIVE_QUESTION,
            questionId: question.id,
          },
        });
        if (existing) {
          return { savedPublicId: existing.publicId, saved: true };
        }
        const created = await this.prisma.savedItem.create({
          data: {
            anonymousUserId: userId,
            itemType: SavedItemType.PERSPECTIVE_QUESTION,
            questionId: question.id,
          },
          select: { publicId: true },
        });
        return { savedPublicId: created.publicId, saved: true };
      }

      case SavedItemType.KINDNESS_MESSAGE: {
        const msg = await this.prisma.kindnessMessage.findUnique({
          where: { publicId: dto.targetPublicId },
          select: { id: true, recipientId: true, senderId: true, deletedAt: true },
        });
        if (!msg || msg.deletedAt || (msg.recipientId !== userId && msg.senderId !== userId)) {
          throw new ForbiddenException('You can only save kindness messages sent to or by you.');
        }
        const existing = await this.prisma.savedItem.findFirst({
          where: {
            anonymousUserId: userId,
            itemType: SavedItemType.KINDNESS_MESSAGE,
            kindnessMessageId: msg.id,
          },
        });
        if (existing) {
          return { savedPublicId: existing.publicId, saved: true };
        }
        const created = await this.prisma.savedItem.create({
          data: {
            anonymousUserId: userId,
            itemType: SavedItemType.KINDNESS_MESSAGE,
            kindnessMessageId: msg.id,
          },
          select: { publicId: true },
        });
        return { savedPublicId: created.publicId, saved: true };
      }

      default: {
        const _exhaustive: never = dto.itemType;
        throw new BadRequestException(`Unsupported saved item type: ${String(_exhaustive)}`);
      }
    }
  }

  async removeSavedItem(session: ActiveAnonymousSession, savedPublicId: string) {
    const deleted = await this.prisma.savedItem.deleteMany({
      where: {
        publicId: savedPublicId,
        anonymousUserId: session.anonymousUserId,
      },
    });
    if (deleted.count === 0) {
      throw new NotFoundException('Saved moment not found.');
    }
    return { saved: false };
  }
}
