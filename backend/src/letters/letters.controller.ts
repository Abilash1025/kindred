import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
  CreateLetterDto,
  ListLettersQueryDto,
  ReceiveLetterDto,
  ReplyLetterDto,
} from './dto/letter.dto.js';
import { LettersService } from './letters.service.js';

@ApiTags('Letters Across the World')
@Controller('api/letters')
export class LettersController {
  constructor(private readonly lettersService: LettersService) {}

  @Get()
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'Browse public letters with optional category, country, and search filters' })
  listPublicLetters(
    @OptionalSession() session: ActiveAnonymousSession | null,
    @Query() query: ListLettersQueryDto,
  ) {
    return this.lettersService.listPublicLetters(session, query);
  }

  @Get('queue-stats')
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'Check count of undelivered letters currently waiting in the stranger queue' })
  getQueueStats(@OptionalSession() session: ActiveAnonymousSession | null) {
    return this.lettersService.getQueueStats(session);
  }

  @Post()
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Write a new anonymous public or private letter' })
  createLetter(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: CreateLetterDto,
  ) {
    return this.lettersService.createLetter(session, dto);
  }

  @Post('receive')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @ApiOperation({ summary: 'Match and open one undelivered stranger letter from the delivery queue' })
  receiveLetter(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: ReceiveLetterDto,
  ) {
    return this.lettersService.receiveLetterFromQueue(session, dto);
  }

  @Get(':publicId')
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'Read a public letter or a private letter owned/delivered to current session' })
  getLetterDetail(
    @OptionalSession() session: ActiveAnonymousSession | null,
    @Param('publicId', ParseUUIDPipe) publicId: string,
  ) {
    return this.lettersService.getLetterDetail(session, publicId);
  }

  @Post(':publicId/replies')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send an anonymous reply to a letter' })
  replyToLetter(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
    @Body() dto: ReplyLetterDto,
  ) {
    return this.lettersService.replyToLetter(session, publicId, dto);
  }
}
