import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type ActiveAnonymousSession,
  CurrentSession,
} from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { CreateReportDto } from './dto/report.dto.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Reports')
@Controller('api/reports')
@UseGuards(AnonymousSessionGuard, CsrfGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Submit an abuse/safety report for any public or received item' })
  createReport(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: CreateReportDto,
  ) {
    return this.reportsService.createReport(session, dto);
  }
}
