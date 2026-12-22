import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ModerationAction,
  ModerationStatus,
  NotificationType,
  ReportTargetType,
  SavedItemType,
} from '@prisma/client';
import { pollResult } from './poll.js';
import { reactionsFor } from './reactions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModerationService } from '../moderation/moderation.service.js';
import { BlocksService } from '../blocks/blocks.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import { pageArgs } from '../common/dto/page-query.dto.js';
import type {
  AppreciateAnswerDto,
  CreateAnswerDto,
  CreateQuestionDto,
  ListQuestionsQueryDto,
} from './dto/perspective.dto.js';

@Injectable()
export class PerspectivesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
    private readonly blocksService: BlocksService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listQuestions(
    session: ActiveAnonymousSession | null,
    query: ListQuestionsQueryDto,
  ) {
    const blockedIds = session
      ? await this.blocksService.getExcludedUserIds(session.anonymousUserId)
      : [];

    const questions = await this.prisma.perspectiveQuestion.findMany({
      where: {
        deletedAt: null,
        moderationStatus: ModerationStatus.APPROVED,
        ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
        ...(query.category ? { category: query.category } : {}),
        AND: [
          ...(query.country && query.country !== 'ANY'
            ? [{ OR: [{ countryPreference: query.country }, { originCountry: query.country }] }]
            : []),
          ...(query.search?.trim()
            ? [{ OR: [{ title: { contains: query.search.trim() } }, { context: { contains: query.search.trim() } }] }]
            : []),
        ],
      },
      ...pageArgs(query),
      select: {
        id: true,
        publicId: true,
        authorId: true,
        title: true,
        context: true,
        category: true,
        countryPreference: true,
        originCountry: true,
        createdAt: true,
        poll:true,
        votes:{select:{userId:true,choices:true}},
        _count: {
          select: {
            answers: {
              where: {
                deletedAt: null,
                moderationStatus: ModerationStatus.APPROVED,
              },
            },
          },
        },
      },
    });

    const savedMap = new Map<number, string>();
    if (session && questions.length > 0) {
      const saved = await this.prisma.savedItem.findMany({
        where: {
          anonymousUserId: session.anonymousUserId,
          itemType: SavedItemType.PERSPECTIVE_QUESTION,
          questionId: { in: questions.map((q) => q.id) },
        },
        select: { questionId: true, publicId: true },
      });
      for (const s of saved) {
        if (s.questionId) {
          savedMap.set(s.questionId, s.publicId);
        }
      }
    }

    const reactions=await reactionsFor(this.prisma,'question',questions,session?.anonymousUserId);
    return questions.map((q) => ({
      reaction:reactions.get(q.publicId),
      poll:pollResult(q.poll,q.votes,session?.anonymousUserId??null),
      publicId: q.publicId,
      title: q.title,
      context: q.context,
      category: q.category,
      countryPreference: q.countryPreference,
      originCountry: q.originCountry,
      answerCount: q._count.answers,
      isOwn: session ? q.authorId === session.anonymousUserId : false,
      savedPublicId: savedMap.get(q.id) ?? null,
      createdAt: q.createdAt.toISOString(),
    }));
  }

  /** How many approved questions were asked from each country, for the globe. */
  async countQuestionsByCountry(session: ActiveAnonymousSession | null) {
    const blockedIds = session
      ? await this.blocksService.getExcludedUserIds(session.anonymousUserId)
      : [];

    const groups = await this.prisma.perspectiveQuestion.groupBy({
      by: ['originCountry'],
      where: {
        deletedAt: null,
        moderationStatus: ModerationStatus.APPROVED,
        originCountry: { not: null },
        ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
      },
      _count: { _all: true },
    });

    return groups
      .filter((g): g is typeof g & { originCountry: string } => g.originCountry !== null)
      .map((g) => ({ country: g.originCountry, count: g._count._all }))
      .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
  }

  async createQuestion(session: ActiveAnonymousSession, dto: CreateQuestionDto) {
    if (dto.multiple && !dto.options) throw new BadRequestException('Add poll choices.');
    const options = dto.options?.map(option=>{
      const result=this.moderationService.assessText(option.trim(),{rejectOnPii:true});
      if(!result.sanitizedText.trim() || result.moderationStatus!==ModerationStatus.APPROVED){
        throw new BadRequestException('Please revise your poll choices.');
      }
      return result.sanitizedText.trim();
    });
    if(options && new Set(options.map(s=>s.toLowerCase())).size!==options.length){
      throw new BadRequestException('Choose distinct poll options.');
    }
    const titleAssessment = this.moderationService.assessText(dto.title, { rejectOnPii: true });
    if (titleAssessment.moderationStatus === ModerationStatus.REJECTED) {
      throw new BadRequestException(
        'Your question could not be published due to unsafe or abusive language.',
      );
    }

    let sanitizedContext: string | null = null;
    let contextFlagged = false;
    let maxRisk = titleAssessment.riskScore;
    let reason = titleAssessment.reason;

    if (dto.context && dto.context.trim().length > 0) {
      const contextAssessment = this.moderationService.assessText(dto.context);
      if (contextAssessment.moderationStatus === ModerationStatus.REJECTED) {
        throw new BadRequestException(
          'Your question context could not be published due to unsafe content.',
        );
      }
      sanitizedContext = contextAssessment.sanitizedText;
      contextFlagged = contextAssessment.moderationStatus === ModerationStatus.FLAGGED;
      maxRisk = Math.max(maxRisk, contextAssessment.riskScore);
      reason = contextAssessment.reason || reason;
    }

    const isFlagged =
      titleAssessment.moderationStatus === ModerationStatus.FLAGGED || contextFlagged;

    const originCountry =
      dto.originCountry && dto.originCountry !== ''
        ? dto.originCountry
        : session.preferredRegion;

    const created = await this.prisma.perspectiveQuestion.create({
      data: {
        authorId: session.anonymousUserId,
        title: titleAssessment.sanitizedText.slice(0, 180),
        poll:options?{options,multiple:dto.multiple===true}:undefined,
        context: sanitizedContext,
        category: dto.category,
        countryPreference: dto.countryPreference || 'ANY',
        originCountry: originCountry ?? null,
        moderationStatus: isFlagged ? ModerationStatus.FLAGGED : ModerationStatus.APPROVED,
      },
      select: {
        publicId: true,
        title: true,
        category: true,
        moderationStatus: true,
        createdAt: true,
      },
    });

    if (isFlagged) {
      await this.moderationService.recordModerationEvent({
        targetType: ReportTargetType.PERSPECTIVE_QUESTION,
        targetPublicId: created.publicId,
        action: ModerationAction.AUTO_FLAGGED,
        reason: reason || 'Question held for review',
        riskScore: maxRisk,
      });
    }

    return {
      publicId: created.publicId,
      title: created.title,
      poll:options?{options,multiple:dto.multiple===true,voters:0,counts:options.map(()=>0),selected:[]}:null,
      category: created.category,
      heldForReview: created.moderationStatus !== ModerationStatus.APPROVED,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async getQuestionDetail(session: ActiveAnonymousSession | null, publicId: string) {
    const question = await this.prisma.perspectiveQuestion.findUnique({
      where: { publicId },
      include:{votes:{select:{userId:true,choices:true}}},
    });

    if (!question || question.deletedAt) {
      throw new NotFoundException('Question not found.');
    }

    const userId = session?.anonymousUserId ?? null;
    const isOwnQuestion = userId !== null && question.authorId === userId;

    if (question.moderationStatus !== ModerationStatus.APPROVED && !isOwnQuestion) {
      throw new NotFoundException('Question not found.');
    }

    if (userId !== null && !isOwnQuestion) {
      const blocked = await this.blocksService.isBlockedPair(userId, question.authorId);
      if (blocked) {
        throw new ForbiddenException('This question is unavailable due to a safety block.');
      }
    }

    const blockedIds = userId ? await this.blocksService.getExcludedUserIds(userId) : [];

    const answers = await this.prisma.perspectiveAnswer.findMany({
      where: {
        questionId: question.id,
        deletedAt: null,
        moderationStatus: ModerationStatus.APPROVED,
        ...(blockedIds.length > 0 ? { authorId: { notIn: blockedIds } } : {}),
      },
      orderBy: [{ isAppreciatedByAuthor: 'desc' }, { createdAt: 'asc' }],
      select: {
        publicId: true,
        authorId: true,
        content: true,
        authorCountry: true,
        isAppreciatedByAuthor: true,
        appreciatedAt: true,
        appreciationNote: true,
        createdAt: true,
      },
    });

    let savedPublicId: string | null = null;
    if (userId !== null) {
      const saved = await this.prisma.savedItem.findFirst({
        where: {
          anonymousUserId: userId,
          itemType: SavedItemType.PERSPECTIVE_QUESTION,
          questionId: question.id,
        },
        select: { publicId: true },
      });
      savedPublicId = saved?.publicId ?? null;
    }

    return {
      publicId: question.publicId,
      title: question.title,
      context: question.context,
      poll:pollResult(question.poll,question.votes,userId),
      category: question.category,
      countryPreference: question.countryPreference,
      originCountry: question.originCountry,
      isOwnQuestion,
      savedPublicId,
      createdAt: question.createdAt.toISOString(),
      answers: answers.map((ans) => ({
        publicId: ans.publicId,
        content: ans.content,
        authorCountry: ans.authorCountry,
        isOwnAnswer: userId !== null && ans.authorId === userId,
        isAppreciatedByAuthor: ans.isAppreciatedByAuthor,
        appreciatedAt: ans.appreciatedAt?.toISOString() ?? null,
        appreciationNote:
          isOwnQuestion || (userId !== null && ans.authorId === userId)
            ? ans.appreciationNote
            : null,
        createdAt: ans.createdAt.toISOString(),
      })),
    };
  }

  async addAnswer(
    session: ActiveAnonymousSession,
    questionPublicId: string,
    dto: CreateAnswerDto,
  ) {
    const question = await this.prisma.perspectiveQuestion.findUnique({
      where: { publicId: questionPublicId },
    });

    if (
      !question ||
      question.deletedAt ||
      question.moderationStatus !== ModerationStatus.APPROVED
    ) {
      throw new NotFoundException('Question not found.');
    }

    const userId = session.anonymousUserId;
    const isBlocked = await this.blocksService.isBlockedPair(userId, question.authorId);
    if (isBlocked) {
      throw new ForbiddenException('Cannot answer because a block exists between participants.');
    }

    const assessment = this.moderationService.assessText(dto.content);
    if (assessment.moderationStatus === ModerationStatus.REJECTED) {
      throw new BadRequestException(
        'Your answer could not be posted because it contains unsafe or abusive content.',
      );
    }

    const authorCountry =
      dto.authorCountry && dto.authorCountry !== ''
        ? dto.authorCountry
        : session.preferredRegion;

    const answer = await this.prisma.perspectiveAnswer.create({
      data: {
        questionId: question.id,
        authorId: userId,
        content: assessment.sanitizedText,
        authorCountry: authorCountry ?? null,
        moderationStatus: assessment.moderationStatus,
      },
      select: {
        publicId: true,
        content: true,
        authorCountry: true,
        moderationStatus: true,
        createdAt: true,
      },
    });

    if (assessment.moderationStatus === ModerationStatus.APPROVED) {
      if (question.authorId !== userId) {
        await this.notificationsService.notifyUser({
          recipientId: question.authorId,
          type: NotificationType.PERSPECTIVE_ANSWER_RECEIVED,
          title: 'Someone answered your question',
          body: `A new perspective was shared on "${question.title}".`,
          actionPath: `/perspectives/${question.publicId}`,
          referencePublicId: question.publicId,
        });
      }
    } else {
      await this.moderationService.recordModerationEvent({
        targetType: ReportTargetType.PERSPECTIVE_ANSWER,
        targetPublicId: answer.publicId,
        action: ModerationAction.AUTO_FLAGGED,
        reason: assessment.reason || 'Answer flagged for moderation',
        riskScore: assessment.riskScore,
      });
    }

    return {
      publicId: answer.publicId,
      content: answer.content,
      authorCountry: answer.authorCountry,
      isOwnAnswer: true,
      isAppreciatedByAuthor: false,
      heldForReview: answer.moderationStatus !== ModerationStatus.APPROVED,
      createdAt: answer.createdAt.toISOString(),
    };
  }

  async appreciateAnswer(
    session: ActiveAnonymousSession,
    answerPublicId: string,
    dto: AppreciateAnswerDto,
  ) {
    const answer = await this.prisma.perspectiveAnswer.findUnique({
      where: { publicId: answerPublicId },
      include: {
        question: { select: { id: true, publicId: true, title: true, authorId: true } },
      },
    });

    if (!answer || answer.deletedAt) {
      throw new NotFoundException('Answer not found.');
    }

    if (answer.question.authorId !== session.anonymousUserId) {
      throw new ForbiddenException('Only the question author can appreciate an answer.');
    }

    if (answer.authorId === session.anonymousUserId) {
      throw new BadRequestException('Cannot appreciate your own answer.');
    }

    let note: string | null = null;
    if (dto.note && dto.note.trim().length > 0) {
      const assessed = this.moderationService.assessText(dto.note, { rejectOnPii: true });
      if (assessed.moderationStatus === ModerationStatus.REJECTED) {
        throw new BadRequestException('Appreciation note contains unsafe language.');
      }
      note = assessed.sanitizedText.slice(0, 240);
    }

    const updated = await this.prisma.perspectiveAnswer.update({
      where: { id: answer.id },
      data: {
        isAppreciatedByAuthor: true,
        appreciatedAt: new Date(),
        appreciationNote: note,
      },
      select: {
        publicId: true,
        isAppreciatedByAuthor: true,
        appreciatedAt: true,
        appreciationNote: true,
      },
    });

    await this.notificationsService.notifyUser({
      recipientId: answer.authorId,
      type: NotificationType.PERSPECTIVE_APPRECIATED,
      title: 'Your perspective was appreciated',
      body: note
        ? `The question author shared: "${note}"`
        : `Your perspective on "${answer.question.title}" helped the person who asked.`,
      actionPath: `/perspectives/${answer.question.publicId}`,
      referencePublicId: answer.question.publicId,
    });

    return {
      publicId: updated.publicId,
      isAppreciatedByAuthor: updated.isAppreciatedByAuthor,
      appreciatedAt: updated.appreciatedAt?.toISOString() ?? null,
      appreciationNote: updated.appreciationNote,
    };
  }
}
