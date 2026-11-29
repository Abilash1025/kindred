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
  AppreciateAnswerDto,
  CreateAnswerDto,
  CreateQuestionDto,
  ListQuestionsQueryDto,
} from './dto/perspective.dto.js';
import { PerspectivesService } from './perspectives.service.js';

@ApiTags('Borrow My Perspective')
@Controller('api/perspectives')
export class PerspectivesController {
  constructor(private readonly perspectivesService: PerspectivesService) {}

  @Get('questions')
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'List public perspective questions with optional filters' })
  listQuestions(
    @OptionalSession() session: ActiveAnonymousSession | null,
    @Query() query: ListQuestionsQueryDto,
  ) {
    return this.perspectivesService.listQuestions(session, query);
  }

  @Get('countries')
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'Question counts per origin country, used by the globe' })
  countQuestionsByCountry(@OptionalSession() session: ActiveAnonymousSession | null) {
    return this.perspectivesService.countQuestionsByCountry(session);
  }

  @Post('questions')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish a new anonymous question to the world' })
  createQuestion(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.perspectivesService.createQuestion(session, dto);
  }

  @Get('questions/:publicId')
  @UseGuards(OptionalAnonymousSessionGuard)
  @ApiOperation({ summary: 'View a question and all approved answers grouped beneath it' })
  getQuestionDetail(
    @OptionalSession() session: ActiveAnonymousSession | null,
    @Param('publicId', ParseUUIDPipe) publicId: string,
  ) {
    return this.perspectivesService.getQuestionDetail(session, publicId);
  }

  @Post('questions/:publicId/answers')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Contribute an anonymous perspective answer to a question' })
  addAnswer(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
    @Body() dto: CreateAnswerDto,
  ) {
    return this.perspectivesService.addAnswer(session, publicId, dto);
  }

  @Post('answers/:publicId/appreciate')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Privately appreciate a helpful answer as the question author' })
  appreciateAnswer(
    @CurrentSession() session: ActiveAnonymousSession,
    @Param('publicId', ParseUUIDPipe) publicId: string,
    @Body() dto: AppreciateAnswerDto,
  ) {
    return this.perspectivesService.appreciateAnswer(session, publicId, dto);
  }
}
