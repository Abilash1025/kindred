import { Injectable, BadRequestException } from '@nestjs/common';
import {
  ModerationAction,
  ModerationStatus,
  ReportTargetType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { sanitizePlainText } from '../common/utils/sanitize.util.js';

export interface ModerationAssessment {
  sanitizedText: string;
  moderationStatus: ModerationStatus;
  riskScore: number;
  reason: string | null;
}

const SEVERE_ABUSE_PATTERNS: readonly RegExp[] = [
  /\b(kill yourself|kys|go die)\b/i,
  /\b(i will find you|doxx|swat you)\b/i,
];

const SPAM_PATTERNS: readonly RegExp[] = [
  /(https?:\/\/\S+.*){2,}/i,
  /\b(telegram|whatsapp|dm me on|click here|free crypto|casino|forex|onlyfans)\b/i,
  /(.)\1{14,}/,
];

const PII_PATTERNS: readonly RegExp[] = [
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
  /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/,
];

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  assessText(
    rawText: string,
    options: { rejectOnPii?: boolean; contextLabel?: string } = {},
  ): ModerationAssessment {
    const sanitizedText = sanitizePlainText(rawText);
    if (!sanitizedText) {
      throw new BadRequestException('Content cannot be empty after sanitization.');
    }

    let riskScore = 0;
    const reasons: string[] = [];

    for (const pattern of SEVERE_ABUSE_PATTERNS) {
      if (pattern.test(sanitizedText)) {
        riskScore += 90;
        reasons.push('Harmful or abusive phrasing detected');
        break;
      }
    }

    for (const pattern of SPAM_PATTERNS) {
      if (pattern.test(sanitizedText)) {
        riskScore += 55;
        reasons.push('Spam or promotional link pattern detected');
        break;
      }
    }

    for (const pattern of PII_PATTERNS) {
      if (pattern.test(sanitizedText)) {
        riskScore += options.rejectOnPii ? 60 : 25;
        reasons.push('Potential personal contact information detected');
        break;
      }
    }

    if (riskScore >= 80) {
      return {
        sanitizedText,
        moderationStatus: ModerationStatus.REJECTED,
        riskScore,
        reason: reasons.join('; '),
      };
    }

    if (riskScore >= 45) {
      return {
        sanitizedText,
        moderationStatus: ModerationStatus.FLAGGED,
        riskScore,
        reason: reasons.join('; '),
      };
    }

    return {
      sanitizedText,
      moderationStatus: ModerationStatus.APPROVED,
      riskScore,
      reason: reasons.length > 0 ? reasons.join('; ') : null,
    };
  }

  async recordModerationEvent(params: {
    targetType: ReportTargetType;
    targetPublicId: string;
    action: ModerationAction;
    reason: string;
    riskScore?: number;
    retentionDays?: number;
  }): Promise<void> {
    const retentionUntil = params.retentionDays
      ? new Date(Date.now() + params.retentionDays * 24 * 60 * 60 * 1000)
      : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

    await this.prisma.moderationRecord.create({
      data: {
        targetType: params.targetType,
        targetPublicId: params.targetPublicId,
        action: params.action,
        reason: params.reason.slice(0, 255),
        riskScore: params.riskScore ?? 0,
        retentionUntil,
      },
    });
  }

  async resolveTargetOwner(
    targetType: ReportTargetType,
    targetPublicId: string,
  ): Promise<{ ownerId: number } | null> {
    switch (targetType) {
      case ReportTargetType.LETTER: {
        const letter = await this.prisma.letter.findUnique({
          where: { publicId: targetPublicId },
          select: { authorId: true, deletedAt: true },
        });
        return letter && !letter.deletedAt ? { ownerId: letter.authorId } : null;
      }
      case ReportTargetType.LETTER_REPLY: {
        const reply = await this.prisma.letterReply.findUnique({
          where: { publicId: targetPublicId },
          select: { authorId: true, deletedAt: true },
        });
        return reply && !reply.deletedAt ? { ownerId: reply.authorId } : null;
      }
      case ReportTargetType.KINDNESS_MESSAGE: {
        const msg = await this.prisma.kindnessMessage.findUnique({
          where: { publicId: targetPublicId },
          select: { senderId: true, deletedAt: true },
        });
        return msg && !msg.deletedAt ? { ownerId: msg.senderId } : null;
      }
      case ReportTargetType.PERSPECTIVE_QUESTION: {
        const q = await this.prisma.perspectiveQuestion.findUnique({
          where: { publicId: targetPublicId },
          select: { authorId: true, deletedAt: true },
        });
        return q && !q.deletedAt ? { ownerId: q.authorId } : null;
      }
      case ReportTargetType.PERSPECTIVE_ANSWER: {
        const ans = await this.prisma.perspectiveAnswer.findUnique({
          where: { publicId: targetPublicId },
          select: { authorId: true, deletedAt: true },
        });
        return ans && !ans.deletedAt ? { ownerId: ans.authorId } : null;
      }
      case ReportTargetType.CONVERSATION_MESSAGE: {
        const cMsg = await this.prisma.conversationMessage.findUnique({
          where: { publicId: targetPublicId },
          select: { senderId: true, deletedAt: true },
        });
        return cMsg && !cMsg.deletedAt ? { ownerId: cMsg.senderId } : null;
      }
      default: {
        const _exhaustive: never = targetType;
        throw new BadRequestException(`Unsupported target type: ${String(_exhaustive)}`);
      }
    }
  }

  async hideTargetContent(
    targetType: ReportTargetType,
    targetPublicId: string,
  ): Promise<void> {
    switch (targetType) {
      case ReportTargetType.LETTER:
        await this.prisma.letter.updateMany({
          where: { publicId: targetPublicId },
          data: { moderationStatus: ModerationStatus.FLAGGED },
        });
        break;
      case ReportTargetType.LETTER_REPLY:
        await this.prisma.letterReply.updateMany({
          where: { publicId: targetPublicId },
          data: { moderationStatus: ModerationStatus.FLAGGED },
        });
        break;
      case ReportTargetType.KINDNESS_MESSAGE:
        await this.prisma.kindnessMessage.updateMany({
          where: { publicId: targetPublicId },
          data: { moderationStatus: ModerationStatus.FLAGGED },
        });
        break;
      case ReportTargetType.PERSPECTIVE_QUESTION:
        await this.prisma.perspectiveQuestion.updateMany({
          where: { publicId: targetPublicId },
          data: { moderationStatus: ModerationStatus.FLAGGED },
        });
        break;
      case ReportTargetType.PERSPECTIVE_ANSWER:
        await this.prisma.perspectiveAnswer.updateMany({
          where: { publicId: targetPublicId },
          data: { moderationStatus: ModerationStatus.FLAGGED },
        });
        break;
      case ReportTargetType.CONVERSATION_MESSAGE:
        await this.prisma.conversationMessage.updateMany({
          where: { publicId: targetPublicId },
          data: { moderationStatus: ModerationStatus.FLAGGED },
        });
        break;
      default: {
        const _exhaustive: never = targetType;
        throw new BadRequestException(`Unsupported target type: ${String(_exhaustive)}`);
      }
    }
  }

  async purgeExpiredRetentionData(): Promise<{ purgedRecords: number }> {
    const now = new Date();
    const expiredModeration = await this.prisma.moderationRecord.deleteMany({
      where: {
        retentionUntil: { lte: now },
      },
    });
    return { purgedRecords: expiredModeration.count };
  }
}
