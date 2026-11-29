import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConsentStatus,
  ConversationSourceType,
  ConversationStatus,
  ModerationAction,
  ModerationStatus,
  NotificationType,
  ReportTargetType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { BlocksService } from '../blocks/blocks.service.js';
import { ModerationService } from '../moderation/moderation.service.js';
import { NotificationsGateway } from '../notifications/notifications.gateway.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type {
  RequestConversationDto,
  RespondConversationDto,
  SendConversationMessageDto,
} from './dto/conversation.dto.js';

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly blocksService: BlocksService,
    private readonly moderationService: ModerationService,
    private readonly notificationsService: NotificationsService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async listConversations(session: ActiveAnonymousSession) {
    const userId = session.anonymousUserId;

    const conversations = await this.prisma.conversation.findMany({
      where: {
        participants: {
          some: { anonymousUserId: userId },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 40,
      include: {
        sourceLetter: { select: { publicId: true, title: true } },
        sourceQuestion: { select: { publicId: true, title: true } },
        participants: {
          select: {
            anonymousUserId: true,
            alias: true,
            consentStatus: true,
            lastReadAt: true,
          },
        },
        messages: {
          where: { deletedAt: null, moderationStatus: ModerationStatus.APPROVED },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            content: true,
            createdAt: true,
            senderId: true,
          },
        },
      },
    });

    return conversations.map((conv) => {
      const me = conv.participants.find((p) => p.anonymousUserId === userId);
      const other = conv.participants.find((p) => p.anonymousUserId !== userId);
      const latestMsg = conv.messages[0] ?? null;

      return {
        publicId: conv.publicId,
        sourceType: conv.sourceType,
        sourcePublicId: conv.sourceLetter?.publicId ?? conv.sourceQuestion?.publicId ?? null,
        sourceTitle: conv.sourceLetter?.title ?? conv.sourceQuestion?.title ?? 'Shared connection',
        status: conv.status,
        myAlias: me?.alias ?? 'Kindred Voice',
        otherAlias: other?.alias ?? 'Kindred Stranger',
        myConsentStatus: me?.consentStatus ?? ConsentStatus.PENDING,
        otherConsentStatus: other?.consentStatus ?? ConsentStatus.PENDING,
        initiatedByMe: conv.initiatedById === userId,
        latestMessage: latestMsg
          ? {
              excerpt: latestMsg.content.slice(0, 140),
              isOwn: latestMsg.senderId === userId,
              createdAt: latestMsg.createdAt.toISOString(),
            }
          : null,
        createdAt: conv.createdAt.toISOString(),
        updatedAt: conv.updatedAt.toISOString(),
      };
    });
  }

  async requestConversation(session: ActiveAnonymousSession, dto: RequestConversationDto) {
    const userId = session.anonymousUserId;
    let partnerId: number | null = null;
    let sourceLetterId: number | null = null;
    let sourceQuestionId: number | null = null;
    let sourceAnswerId: number | null = null;
    let contextTitle = 'a shared moment';

    switch (dto.sourceType) {
      case ConversationSourceType.LETTER: {
        const letter = await this.prisma.letter.findUnique({
          where: { publicId: dto.sourcePublicId },
          include: {
            deliveries: { select: { recipientUserId: true } },
          },
        });
        if (!letter || letter.deletedAt) {
          throw new NotFoundException('Letter not found.');
        }
        sourceLetterId = letter.id;
        contextTitle = letter.title;

        if (dto.targetItemPublicId) {
          const reply = await this.prisma.letterReply.findUnique({
            where: { publicId: dto.targetItemPublicId },
            select: { letterId: true, authorId: true, recipientUserId: true, deletedAt: true },
          });
          if (!reply || reply.deletedAt || reply.letterId !== letter.id) {
            throw new NotFoundException('Reply not found on this letter.');
          }
          partnerId = reply.authorId === userId ? letter.authorId : reply.authorId;
        } else if (letter.authorId !== userId) {
          const hasAccess =
            letter.visibility === 'PUBLIC' ||
            letter.deliveries.some((d) => d.recipientUserId === userId);
          if (!hasAccess) {
            throw new ForbiddenException('You do not have access to this letter.');
          }
          partnerId = letter.authorId;
        } else if (letter.deliveries.length === 1) {
          partnerId = letter.deliveries[0].recipientUserId;
        } else {
          throw new BadRequestException(
            'Select a specific reply to invite that stranger into a private conversation.',
          );
        }
        break;
      }

      case ConversationSourceType.PERSPECTIVE: {
        const question = await this.prisma.perspectiveQuestion.findUnique({
          where: { publicId: dto.sourcePublicId },
          select: { id: true, authorId: true, title: true, deletedAt: true },
        });
        if (!question || question.deletedAt) {
          throw new NotFoundException('Question not found.');
        }
        sourceQuestionId = question.id;
        contextTitle = question.title;

        if (dto.targetItemPublicId) {
          const answer = await this.prisma.perspectiveAnswer.findUnique({
            where: { publicId: dto.targetItemPublicId },
            select: { id: true, questionId: true, authorId: true, deletedAt: true },
          });
          if (!answer || answer.deletedAt || answer.questionId !== question.id) {
            throw new NotFoundException('Answer not found for this question.');
          }
          sourceAnswerId = answer.id;
          partnerId = answer.authorId === userId ? question.authorId : answer.authorId;
        } else {
          if (question.authorId === userId) {
            throw new BadRequestException(
              'Select an answer to invite that contributor into a private conversation.',
            );
          }
          partnerId = question.authorId;
        }
        break;
      }

      default: {
        const _exhaustive: never = dto.sourceType;
        throw new BadRequestException(`Unsupported source type: ${String(_exhaustive)}`);
      }
    }

    if (partnerId === null || partnerId === userId) {
      throw new BadRequestException('Cannot initiate a private conversation with yourself.');
    }

    const blocked = await this.blocksService.isBlockedPair(userId, partnerId);
    if (blocked) {
      throw new ForbiddenException(
        'Cannot request a conversation due to an active safety block.',
      );
    }

    const existing = await this.prisma.conversation.findFirst({
      where: {
        sourceType: dto.sourceType,
        ...(sourceLetterId ? { sourceLetterId } : {}),
        ...(sourceQuestionId ? { sourceQuestionId } : {}),
        status: { in: [ConversationStatus.PENDING_CONSENT, ConversationStatus.ACTIVE] },
        AND: [
          { participants: { some: { anonymousUserId: userId } } },
          { participants: { some: { anonymousUserId: partnerId } } },
        ],
      },
      select: { publicId: true, status: true },
    });

    if (existing) {
      return {
        publicId: existing.publicId,
        status: existing.status,
        alreadyExists: true,
      };
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const conv = await tx.conversation.create({
        data: {
          sourceType: dto.sourceType,
          sourceLetterId,
          sourceQuestionId,
          sourceAnswerId,
          initiatedById: userId,
          status: ConversationStatus.PENDING_CONSENT,
        },
        select: { id: true, publicId: true, status: true, createdAt: true },
      });

      await tx.conversationParticipant.createMany({
        data: [
          {
            conversationId: conv.id,
            anonymousUserId: userId,
            alias: 'Traveller A',
            consentStatus: ConsentStatus.ACCEPTED,
            consentedAt: new Date(),
          },
          {
            conversationId: conv.id,
            anonymousUserId: partnerId,
            alias: 'Traveller B',
            consentStatus: ConsentStatus.PENDING,
          },
        ],
      });

      return conv;
    });

    await this.notificationsService.notifyUser({
      recipientId: partnerId,
      type: NotificationType.CONVERSATION_REQUESTED,
      title: 'Private conversation invitation',
      body: `Someone invited you to continue talking privately about "${contextTitle}". Your consent is required.`,
      actionPath: `/inbox?conversation=${created.publicId}`,
      referencePublicId: created.publicId,
    });

    this.gateway.emitConversationEvent(partnerId, 'status', {
      conversationPublicId: created.publicId,
      status: created.status,
    });

    return {
      publicId: created.publicId,
      status: created.status,
      alreadyExists: false,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async respondToInvitation(
    session: ActiveAnonymousSession,
    conversationPublicId: string,
    dto: RespondConversationDto,
  ) {
    const userId = session.anonymousUserId;
    const conv = await this.prisma.conversation.findUnique({
      where: { publicId: conversationPublicId },
      include: {
        participants: true,
        sourceLetter: { select: { title: true } },
        sourceQuestion: { select: { title: true } },
      },
    });

    if (!conv) {
      throw new NotFoundException('Conversation not found.');
    }

    const me = conv.participants.find((p) => p.anonymousUserId === userId);
    const other = conv.participants.find((p) => p.anonymousUserId !== userId);
    if (!me || !other) {
      throw new ForbiddenException('You are not a participant in this conversation.');
    }

    if (conv.status !== ConversationStatus.PENDING_CONSENT) {
      throw new BadRequestException('This conversation invitation is no longer pending.');
    }
    if (me.consentStatus !== ConsentStatus.PENDING) {
      throw new BadRequestException('You have already responded to this invitation.');
    }

    if (dto.accept) {
      const blocked = await this.blocksService.isBlockedPair(userId, other.anonymousUserId);
      if (blocked) {
        throw new ForbiddenException('Cannot accept because a safety block exists.');
      }
    }

    const nextStatus = dto.accept ? ConversationStatus.ACTIVE : ConversationStatus.DECLINED;
    const nextConsent = dto.accept ? ConsentStatus.ACCEPTED : ConsentStatus.DECLINED;
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.conversationParticipant.update({
        where: { id: me.id },
        data: { consentStatus: nextConsent, consentedAt: now },
      }),
      this.prisma.conversation.update({
        where: { id: conv.id },
        data: { status: nextStatus },
      }),
    ]);

    const title = conv.sourceLetter?.title ?? conv.sourceQuestion?.title ?? 'your shared moment';

    if (dto.accept) {
      await Promise.all([
        this.notificationsService.notifyUser({
          recipientId: other.anonymousUserId,
          type: NotificationType.CONVERSATION_ESTABLISHED,
          title: 'A mutual conversation was established',
          body: `Both of you consented to continue talking privately about "${title}".`,
          actionPath: `/inbox?conversation=${conv.publicId}`,
          referencePublicId: conv.publicId,
        }),
        this.notificationsService.notifyUser({
          recipientId: userId,
          type: NotificationType.CONVERSATION_ESTABLISHED,
          title: 'Private conversation opened',
          body: `You accepted the private conversation about "${title}".`,
          actionPath: `/inbox?conversation=${conv.publicId}`,
          referencePublicId: conv.publicId,
        }),
      ]);
    }

    this.gateway.emitConversationEvent(other.anonymousUserId, 'status', {
      conversationPublicId: conv.publicId,
      status: nextStatus,
    });
    this.gateway.emitConversationEvent(userId, 'status', {
      conversationPublicId: conv.publicId,
      status: nextStatus,
    });

    return { publicId: conv.publicId, status: nextStatus };
  }

  async getConversationDetail(session: ActiveAnonymousSession, conversationPublicId: string) {
    const userId = session.anonymousUserId;
    const conv = await this.prisma.conversation.findUnique({
      where: { publicId: conversationPublicId },
      include: {
        sourceLetter: { select: { publicId: true, title: true } },
        sourceQuestion: { select: { publicId: true, title: true } },
        participants: true,
        messages: {
          where: { deletedAt: null, moderationStatus: ModerationStatus.APPROVED },
          orderBy: { createdAt: 'asc' },
          select: {
            publicId: true,
            senderId: true,
            content: true,
            createdAt: true,
          },
        },
      },
    });

    if (!conv) {
      throw new NotFoundException('Conversation not found.');
    }

    const me = conv.participants.find((p) => p.anonymousUserId === userId);
    const other = conv.participants.find((p) => p.anonymousUserId !== userId);
    if (!me || !other) {
      throw new ForbiddenException('You do not have access to this conversation.');
    }

    await this.prisma.conversationParticipant.update({
      where: { id: me.id },
      data: { lastReadAt: new Date() },
    });

    return {
      publicId: conv.publicId,
      sourceType: conv.sourceType,
      sourcePublicId: conv.sourceLetter?.publicId ?? conv.sourceQuestion?.publicId ?? null,
      sourceTitle: conv.sourceLetter?.title ?? conv.sourceQuestion?.title ?? 'Private conversation',
      status: conv.status,
      myAlias: me.alias,
      otherAlias: other.alias,
      myConsentStatus: me.consentStatus,
      otherConsentStatus: other.consentStatus,
      initiatedByMe: conv.initiatedById === userId,
      createdAt: conv.createdAt.toISOString(),
      closedAt: conv.closedAt?.toISOString() ?? null,
      messages: conv.messages.map((m) => ({
        publicId: m.publicId,
        content: m.content,
        isOwn: m.senderId === userId,
        senderAlias: m.senderId === userId ? me.alias : other.alias,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async sendMessage(
    session: ActiveAnonymousSession,
    conversationPublicId: string,
    dto: SendConversationMessageDto,
  ) {
    const userId = session.anonymousUserId;
    const conv = await this.prisma.conversation.findUnique({
      where: { publicId: conversationPublicId },
      include: { participants: true },
    });

    if (!conv) {
      throw new NotFoundException('Conversation not found.');
    }

    const me = conv.participants.find((p) => p.anonymousUserId === userId);
    const other = conv.participants.find((p) => p.anonymousUserId !== userId);
    if (!me || !other) {
      throw new ForbiddenException('You are not a participant in this conversation.');
    }
    if (conv.status !== ConversationStatus.ACTIVE) {
      throw new ForbiddenException(
        'Messages can only be sent once both participants have consented and the conversation is active.',
      );
    }

    const blocked = await this.blocksService.isBlockedPair(userId, other.anonymousUserId);
    if (blocked) {
      throw new ForbiddenException('Cannot send message because a block exists.');
    }

    const assessment = this.moderationService.assessText(dto.content);
    if (assessment.moderationStatus === ModerationStatus.REJECTED) {
      throw new BadRequestException('Message blocked due to abusive or unsafe content.');
    }

    const msg = await this.prisma.conversationMessage.create({
      data: {
        conversationId: conv.id,
        senderId: userId,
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

    if (assessment.moderationStatus !== ModerationStatus.APPROVED) {
      await this.moderationService.recordModerationEvent({
        targetType: ReportTargetType.CONVERSATION_MESSAGE,
        targetPublicId: msg.publicId,
        action: ModerationAction.AUTO_FLAGGED,
        reason: assessment.reason || 'Conversation message flagged for review',
        riskScore: assessment.riskScore,
      });

      return {
        publicId: msg.publicId,
        content: msg.content,
        isOwn: true,
        senderAlias: me.alias,
        heldForReview: true,
        createdAt: msg.createdAt.toISOString(),
      };
    }

    await this.prisma.conversation.update({
      where: { id: conv.id },
      data: { updatedAt: new Date() },
    });

    const outgoingPayload = {
      conversationPublicId: conv.publicId,
      publicId: msg.publicId,
      content: msg.content,
      isOwn: false,
      senderAlias: me.alias,
      createdAt: msg.createdAt.toISOString(),
    };

    this.gateway.emitConversationEvent(other.anonymousUserId, 'message', outgoingPayload);

    await this.notificationsService.notifyUser({
      recipientId: other.anonymousUserId,
      type: NotificationType.CONVERSATION_MESSAGE_RECEIVED,
      title: `New message from ${me.alias}`,
      body: msg.content.slice(0, 120),
      actionPath: `/inbox?conversation=${conv.publicId}`,
      referencePublicId: conv.publicId,
    });

    return {
      publicId: msg.publicId,
      content: msg.content,
      isOwn: true,
      senderAlias: me.alias,
      heldForReview: false,
      createdAt: msg.createdAt.toISOString(),
    };
  }

  async closeConversation(session: ActiveAnonymousSession, conversationPublicId: string) {
    const userId = session.anonymousUserId;
    const conv = await this.prisma.conversation.findUnique({
      where: { publicId: conversationPublicId },
      include: { participants: true },
    });
    if (!conv) {
      throw new NotFoundException('Conversation not found.');
    }

    const me = conv.participants.find((p) => p.anonymousUserId === userId);
    const other = conv.participants.find((p) => p.anonymousUserId !== userId);
    if (!me) {
      throw new ForbiddenException('You do not have access to this conversation.');
    }

    await this.prisma.conversation.update({
      where: { id: conv.id },
      data: { status: ConversationStatus.CLOSED, closedAt: new Date() },
    });

    if (other) {
      this.gateway.emitConversationEvent(other.anonymousUserId, 'status', {
        conversationPublicId: conv.publicId,
        status: ConversationStatus.CLOSED,
      });
    }

    return { publicId: conv.publicId, status: ConversationStatus.CLOSED };
  }
}
