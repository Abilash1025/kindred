import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type ActiveAnonymousSession,
  CurrentSession,
  OptionalSession,
} from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { OptionalAnonymousSessionGuard } from '../common/guards/optional-anonymous-session.guard.js';
import {
  AppreciateKindnessDto,
  GiveKindnessDto,
  RequestKindnessDto,
} from './dto/kindness.dto.js';
import { KindnessService } from './kindness.service.js';

@ApiTags('A Little Kindness')
@Controller('api/kindness')
export class KindnessController {
  constructor(private readonly kindnessService: KindnessService) {}

  @Get('summary')
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'Retrieve live kindness queue status, daily writing prompt, and open requests' })
  getSummary(@OptionalSession() session: ActiveAnonymousSession | null) {
    return this.kindnessService.getSummary(session);
  }

  @Post('requests')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request kindness; matches immediately with an authentic waiting message or queues request' })
  requestKindness(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: RequestKindnessDto,
  ) {
    return this.kindnessService.requestKindness(session, dto);
  }

  @Post('messages')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @ApiOperation({ summary: 'Give kindness to an open request or add to the matching queue' })
  giveKindness(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: GiveKindnessDto,
  ) {
    return this.kindnessService.giveKindness(session, dto);
  }

  @Post('messages/:publicId/appreciate')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send an anonymous appreciation response back to the kindness giver' })
  appreciateKindness(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
    @Body() dto: AppreciateKindnessDto,
  ) {
    return this.kindnessService.appreciateKindness(session, publicId, dto);
  }
}
