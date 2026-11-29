import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '../common/constants/cookies.js';
import {
  type ActiveAnonymousSession,
  CurrentSession,
  OptionalSession,
} from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import { OptionalAnonymousSessionGuard } from '../common/guards/optional-anonymous-session.guard.js';
import {
  AnonymousSessionService,
  type SessionSummaryResponse,
} from './anonymous-session.service.js';
import { RecoverSessionDto, UpdateSessionPreferencesDto } from './dto/session.dto.js';

@ApiTags('Anonymous Session')
@Controller('api/session')
export class AnonymousSessionController {
  constructor(private readonly sessionService: AnonymousSessionService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Ensure or retrieve current server-managed anonymous session without registration',
  })
  async getOrCreateSession(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionSummaryResponse> {
    const cookies = (req.cookies ?? {}) as Record<string, unknown>;
    const rawToken =
      typeof cookies[SESSION_COOKIE_NAME] === 'string' ? cookies[SESSION_COOKIE_NAME] : undefined;

    const { session, rawTokenToSet, csrfToken } = await this.sessionService.resolveOrCreateSession(
      rawToken,
      req.get('user-agent'),
    );

    if (rawTokenToSet) {
      this.sessionService.setSessionCookies(res, rawTokenToSet, csrfToken);
    } else if (cookies[CSRF_COOKIE_NAME] !== csrfToken) {
      res.cookie(CSRF_COOKIE_NAME, csrfToken, {
        sameSite: 'lax',
        secure: process.env.COOKIE_SECURE === 'true',
        path: '/',
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: false,
      });
    }

    return this.sessionService.getSessionSummary(session);
  }

  @Patch('preferences')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @ApiOperation({ summary: 'Update optional anonymous preferences (region / waiting queue)' })
  async updatePreferences(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: UpdateSessionPreferencesDto,
  ): Promise<SessionSummaryResponse> {
    return this.sessionService.updatePreferences(session, dto);
  }

  @Post('recovery-code')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Generate a single-use recovery code (stored hashed; plaintext returned once)',
  })
  async generateRecoveryCode(@CurrentSession() session: ActiveAnonymousSession) {
    return this.sessionService.generateRecoveryCodeForSession(session);
  }

  @Post('recover')
  @UseGuards(OptionalAnonymousSessionGuard, CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore an anonymous identity using a previously saved recovery code' })
  async recoverSession(
    @OptionalSession() currentSession: ActiveAnonymousSession | null,
    @Body() dto: RecoverSessionDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.sessionService.recoverByCode(
      dto.recoveryCode,
      currentSession,
      req.get('user-agent'),
    );

    this.sessionService.setSessionCookies(res, result.rawToken, result.csrfToken);

    return {
      session: result.summary,
      notice: result.notice,
    };
  }

  @Post('reset')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear current anonymous session cookie and start fresh' })
  async resetSession(
    @CurrentSession() session: ActiveAnonymousSession,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessionService.revokeSession(session);
    this.sessionService.clearSessionCookies(res);
    return { cleared: true };
  }
}
