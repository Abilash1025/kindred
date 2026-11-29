import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ModerationAction, ReportStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ModerationService } from '../moderation/moderation.service.js';
import { sanitizePlainText } from '../common/utils/sanitize.util.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type { CreateReportDto } from './dto/report.dto.js';

const AUTO_HIDE_REPORT_THRESHOLD = 3;

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
  ) {}

  async createReport(session: ActiveAnonymousSession, dto: CreateReportDto) {
    const resolved = await this.moderationService.resolveTargetOwner(
      dto.targetType,
      dto.targetPublicId,
    );
    if (!resolved) {
      throw new NotFoundException('Reported item no longer exists.');
    }

    if (resolved.ownerId === session.anonymousUserId) {
      throw new BadRequestException('You cannot report your own submission.');
    }

    const existing = await this.prisma.contentReport.findUnique({
      where: {
        reporterId_targetType_targetPublicId: {
          reporterId: session.anonymousUserId,
          targetType: dto.targetType,
          targetPublicId: dto.targetPublicId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('You have already submitted a report for this item.');
    }

    const details = dto.details ? sanitizePlainText(dto.details).slice(0, 500) : null;

    const report = await this.prisma.contentReport.create({
      data: {
        reporterId: session.anonymousUserId,
        reportedUserId: resolved.ownerId,
        targetType: dto.targetType,
        targetPublicId: dto.targetPublicId,
        reason: dto.reason,
        details,
        status: ReportStatus.OPEN,
      },
      select: {
        publicId: true,
        status: true,
        createdAt: true,
      },
    });

    const totalReports = await this.prisma.contentReport.count({
      where: {
        targetType: dto.targetType,
        targetPublicId: dto.targetPublicId,
      },
    });

    if (totalReports >= AUTO_HIDE_REPORT_THRESHOLD) {
      await this.moderationService.hideTargetContent(dto.targetType, dto.targetPublicId);
      await this.moderationService.recordModerationEvent({
        targetType: dto.targetType,
        targetPublicId: dto.targetPublicId,
        action: ModerationAction.USER_REPORT_ESCALATED,
        reason: `Automatically hidden after reaching ${totalReports} community reports`,
        riskScore: 75,
      });
    }

    return {
      reportPublicId: report.publicId,
      status: report.status,
      escalated: totalReports >= AUTO_HIDE_REPORT_THRESHOLD,
      createdAt: report.createdAt.toISOString(),
    };
  }
}
