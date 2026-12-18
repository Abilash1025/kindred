import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  KindnessMessageStatus,
  LetterStatus,
  LetterVisibility,
  ModerationStatus,
} from '@prisma/client';
import { COUNTRIES } from './common/constants/countries.js';
import { PrismaService } from './prisma/prisma.service.js';

@ApiTags('Platform')
@Controller('api')
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('health')
  @ApiOperation({ summary: 'Health check confirming API and local MySQL connectivity' })
  async getHealth() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      service: 'kindred-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('given')
  @ApiOperation({ summary: 'How many letters, kindness notes, and questions are already on Kindout' })
  async given() {
    const [letters, kindness, questions] = await Promise.all([
      this.prisma.letter.count({
        where: {
          visibility: LetterVisibility.PUBLIC,
          status: LetterStatus.PUBLISHED,
          moderationStatus: ModerationStatus.APPROVED,
          deletedAt: null,
        },
      }),
      this.prisma.kindnessMessage.count({
        where: {
          status: { in: [KindnessMessageStatus.DELIVERED, KindnessMessageStatus.APPRECIATED] },
          moderationStatus: ModerationStatus.APPROVED,
          deletedAt: null,
        },
      }),
      this.prisma.perspectiveQuestion.count({
        where: { moderationStatus: ModerationStatus.APPROVED, deletedAt: null },
      }),
    ]);
    return { letters, kindness, questions };
  }

  @Get('meta')
  @ApiOperation({ summary: 'Retrieve supported countries and platform categories' })
  getMetadata() {
    return {
      countries: COUNTRIES,
      letterCategories: [
        { code: 'LIFE', label: 'Life & Seasons' },
        { code: 'HOPE', label: 'Hope & Patience' },
        { code: 'GRATITUDE', label: 'Gratitude' },
        { code: 'REFLECTION', label: 'Quiet Reflection' },
        { code: 'COURAGE', label: 'Courage' },
        { code: 'HEALING', label: 'Healing' },
        { code: 'EVERYDAY', label: 'Everyday Moments' },
        { code: 'OTHER', label: 'Open Letter' },
      ],
      kindnessCategories: [
        { code: 'DIFFICULT_DAY', label: 'Difficult day' },
        { code: 'MOTIVATION', label: 'Motivation' },
        { code: 'FUTURE_UNCERTAINTY', label: 'Future uncertainty' },
        { code: 'ACHIEVEMENT', label: 'Achievement' },
        { code: 'GENERAL_ENCOURAGEMENT', label: 'General encouragement' },
        { code: 'SURPRISE_ME', label: 'Surprise me' },
      ],
      perspectiveCategories: [
        { code: 'CULTURE', label: 'Culture' },
        { code: 'EDUCATION', label: 'Education' },
        { code: 'RELATIONSHIPS', label: 'Relationships' },
        { code: 'LIFESTYLE', label: 'Lifestyle' },
        { code: 'CAREER', label: 'Career' },
        { code: 'TRAVEL', label: 'Travel' },
        { code: 'PERSONAL_DEVELOPMENT', label: 'Personal development' },
      ],
    };
  }
}
