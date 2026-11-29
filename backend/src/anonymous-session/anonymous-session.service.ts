import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserStatus } from '@prisma/client';
import type { CookieOptions, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_TTL_DAYS,
} from '../common/constants/cookies.js';
import {
  generateOpaqueToken,
  generateRecoveryCode,
  hmacSha256,
  normalizeRecoveryCode,
  sha256,
} from '../common/utils/crypto.util.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type { UpdateSessionPreferencesDto } from './dto/session.dto.js';

export interface SessionSummaryResponse {
  sessionPublicId: string;
  preferredRegion: string | null;
  waitingForLetter: boolean;
  hasRecoveryCode: boolean;
  recoveryHint: string | null;
  unreadNotifications: number;
  csrfToken: string;
  createdAt: string;
}

@Injectable()
export class AnonymousSessionService {
  private readonly hmacSecret: string;
  private readonly cookieSecure: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.hmacSecret =
      this.configService.get<string>('SESSION_HMAC_SECRET') ||
      'kindred-dev-fallback-secret-change-in-production';
    this.cookieSecure = this.configService.get<string>('COOKIE_SECURE') === 'true';
  }

  private getSessionExpiresAt(): Date {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SESSION_TTL_DAYS);
    return expiresAt;
  }

  private hashToken(rawToken: string): string {
    return hmacSha256(this.hmacSecret, rawToken);
  }

  private hashRecovery(normalizedCode: string): string {
    return hmacSha256(this.hmacSecret, `recovery:${normalizedCode}`);
  }

  private hashUserAgent(userAgent: string | undefined): string | null {
    if (!userAgent) {
      return null;
    }
    return sha256(userAgent.slice(0, 250));
  }

  setSessionCookies(res: Response, rawSessionToken: string, csrfToken: string): void {
    const maxAgeMs = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
    const baseOptions: CookieOptions = {
      sameSite: 'lax',
      secure: this.cookieSecure,
      path: '/',
      maxAge: maxAgeMs,
    };

    res.cookie(SESSION_COOKIE_NAME, rawSessionToken, {
      ...baseOptions,
      httpOnly: true,
    });

    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      ...baseOptions,
      httpOnly: false,
    });
  }

  clearSessionCookies(res: Response): void {
    const baseOptions: CookieOptions = {
      sameSite: 'lax',
      secure: this.cookieSecure,
      path: '/',
    };
    res.clearCookie(SESSION_COOKIE_NAME, { ...baseOptions, httpOnly: true });
    res.clearCookie(CSRF_COOKIE_NAME, { ...baseOptions, httpOnly: false });
  }

  async validateRawToken(rawToken: string | undefined): Promise<ActiveAnonymousSession | null> {
    if (!rawToken || rawToken.length < 32) {
      return null;
    }

    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const session = await this.prisma.anonymousSession.findUnique({
      where: { tokenHash },
      include: { anonymousUser: true },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= now ||
      session.anonymousUser.status !== UserStatus.ACTIVE ||
      session.anonymousUser.deletedAt !== null
    ) {
      return null;
    }

    // Touch activity lazily if > 60s stale
    if (now.getTime() - session.lastActiveAt.getTime() > 60_000) {
      await this.prisma.$transaction([
        this.prisma.anonymousSession.update({
          where: { id: session.id },
          data: { lastActiveAt: now },
        }),
        this.prisma.anonymousUser.update({
          where: { id: session.anonymousUserId },
          data: { lastSeenAt: now },
        }),
      ]);
    }

    return {
      anonymousUserId: session.anonymousUserId,
      userPublicId: session.anonymousUser.publicId,
      sessionId: session.id,
      sessionPublicId: session.publicId,
      csrfSecret: session.csrfSecret,
      preferredRegion: session.anonymousUser.preferredRegion,
    };
  }

  async resolveOrCreateSession(
    rawToken: string | undefined,
    userAgent: string | undefined,
  ): Promise<{
    session: ActiveAnonymousSession;
    rawTokenToSet: string | null;
    csrfToken: string;
  }> {
    const existing = await this.validateRawToken(rawToken);
    if (existing) {
      return {
        session: existing,
        rawTokenToSet: null,
        csrfToken: existing.csrfSecret,
      };
    }

    const newRawToken = generateOpaqueToken(32);
    const tokenHash = this.hashToken(newRawToken);
    const csrfSecret = generateOpaqueToken(24);
    const expiresAt = this.getSessionExpiresAt();
    const userAgentHash = this.hashUserAgent(userAgent);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.anonymousUser.create({
        data: { status: UserStatus.ACTIVE },
      });

      const sess = await tx.anonymousSession.create({
        data: {
          anonymousUserId: user.id,
          tokenHash,
          csrfSecret,
          userAgentHash,
          expiresAt,
        },
      });

      return { user, sess };
    });

    return {
      session: {
        anonymousUserId: created.user.id,
        userPublicId: created.user.publicId,
        sessionId: created.sess.id,
        sessionPublicId: created.sess.publicId,
        csrfSecret: created.sess.csrfSecret,
        preferredRegion: created.user.preferredRegion,
      },
      rawTokenToSet: newRawToken,
      csrfToken: csrfSecret,
    };
  }

  async getSessionSummary(session: ActiveAnonymousSession): Promise<SessionSummaryResponse> {
    const [user, activeToken, unreadCount] = await Promise.all([
      this.prisma.anonymousUser.findUnique({
        where: { id: session.anonymousUserId },
        select: {
          preferredRegion: true,
          waitingForLetter: true,
          createdAt: true,
        },
      }),
      this.prisma.recoveryToken.findFirst({
        where: {
          anonymousUserId: session.anonymousUserId,
          revokedAt: null,
          usedAt: null,
        },
        orderBy: { createdAt: 'desc' },
        select: { hintLastFour: true },
      }),
      this.prisma.inboxNotification.count({
        where: {
          recipientId: session.anonymousUserId,
          isRead: false,
        },
      }),
    ]);

    if (!user) {
      throw new NotFoundException('Anonymous session owner not found.');
    }

    return {
      sessionPublicId: session.sessionPublicId,
      preferredRegion: user.preferredRegion,
      waitingForLetter: user.waitingForLetter,
      hasRecoveryCode: Boolean(activeToken),
      recoveryHint: activeToken ? `••••-${activeToken.hintLastFour}` : null,
      unreadNotifications: unreadCount,
      csrfToken: session.csrfSecret,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async updatePreferences(
    session: ActiveAnonymousSession,
    dto: UpdateSessionPreferencesDto,
  ): Promise<SessionSummaryResponse> {
    const data: { preferredRegion?: string | null; waitingForLetter?: boolean } = {};

    if (dto.preferredRegion !== undefined) {
      data.preferredRegion = dto.preferredRegion === '' ? null : dto.preferredRegion;
    }
    if (dto.waitingForLetter !== undefined) {
      data.waitingForLetter = dto.waitingForLetter;
    }

    await this.prisma.anonymousUser.update({
      where: { id: session.anonymousUserId },
      data,
    });

    return this.getSessionSummary(session);
  }

  async generateRecoveryCodeForSession(session: ActiveAnonymousSession): Promise<{
    recoveryCode: string;
    hintLastFour: string;
    warning: string;
  }> {
    const plainCode = generateRecoveryCode();
    const normalized = normalizeRecoveryCode(plainCode);
    const tokenHash = this.hashRecovery(normalized);
    const hintLastFour = normalized.slice(-4);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.recoveryToken.updateMany({
        where: {
          anonymousUserId: session.anonymousUserId,
          revokedAt: null,
          usedAt: null,
        },
        data: { revokedAt: now },
      });

      await tx.recoveryToken.create({
        data: {
          anonymousUserId: session.anonymousUserId,
          tokenHash,
          hintLastFour,
        },
      });
    });

    return {
      recoveryCode: plainCode,
      hintLastFour,
      warning:
        'Save this code offline now. Kindred stores only a cryptographic hash and cannot show this code again. Clearing browser cookies without it will permanently lose access to your anonymous inbox and saved moments.',
    };
  }

  async recoverByCode(
    rawCode: string,
    currentSession: ActiveAnonymousSession | null,
    userAgent: string | undefined,
  ): Promise<{
    summary: SessionSummaryResponse;
    rawToken: string;
    csrfToken: string;
    notice: string;
  }> {
    const normalized = normalizeRecoveryCode(rawCode);
    if (normalized.length < 12) {
      throw new BadRequestException('Invalid recovery code format.');
    }

    const tokenHash = this.hashRecovery(normalized);
    const now = new Date();

    const recoveryRecord = await this.prisma.recoveryToken.findUnique({
      where: { tokenHash },
      include: { anonymousUser: true },
    });

    if (
      !recoveryRecord ||
      recoveryRecord.revokedAt !== null ||
      recoveryRecord.usedAt !== null ||
      (recoveryRecord.expiresAt !== null && recoveryRecord.expiresAt <= now) ||
      recoveryRecord.anonymousUser.status !== UserStatus.ACTIVE ||
      recoveryRecord.anonymousUser.deletedAt !== null
    ) {
      throw new UnauthorizedException('Recovery code is invalid, already used, or expired.');
    }

    const newRawToken = generateOpaqueToken(32);
    const newTokenHash = this.hashToken(newRawToken);
    const csrfSecret = generateOpaqueToken(24);
    const expiresAt = this.getSessionExpiresAt();
    const userAgentHash = this.hashUserAgent(userAgent);

    const newSessionRecord = await this.prisma.$transaction(async (tx) => {
      await tx.recoveryToken.update({
        where: { id: recoveryRecord.id },
        data: { usedAt: now },
      });

      if (currentSession) {
        await tx.anonymousSession.updateMany({
          where: { id: currentSession.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      const sess = await tx.anonymousSession.create({
        data: {
          anonymousUserId: recoveryRecord.anonymousUserId,
          tokenHash: newTokenHash,
          csrfSecret,
          userAgentHash,
          expiresAt,
        },
      });

      await tx.anonymousUser.update({
        where: { id: recoveryRecord.anonymousUserId },
        data: { lastSeenAt: now },
      });

      return sess;
    });

    const recoveredSession: ActiveAnonymousSession = {
      anonymousUserId: recoveryRecord.anonymousUserId,
      userPublicId: recoveryRecord.anonymousUser.publicId,
      sessionId: newSessionRecord.id,
      sessionPublicId: newSessionRecord.publicId,
      csrfSecret: newSessionRecord.csrfSecret,
      preferredRegion: recoveryRecord.anonymousUser.preferredRegion,
    };

    const summary = await this.getSessionSummary(recoveredSession);

    return {
      summary,
      rawToken: newRawToken,
      csrfToken: csrfSecret,
      notice:
        'Your anonymous identity has been restored. Because recovery codes are single-use for your security, please generate a fresh recovery code right away.',
    };
  }

  async revokeSession(session: ActiveAnonymousSession): Promise<void> {
    await this.prisma.anonymousSession.updateMany({
      where: { id: session.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
