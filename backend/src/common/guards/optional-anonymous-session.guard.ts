import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { SESSION_COOKIE_NAME } from '../constants/cookies.js';
import type { RequestWithSession } from '../decorators/current-session.decorator.js';
import { AnonymousSessionService } from '../../anonymous-session/anonymous-session.service.js';

@Injectable()
export class OptionalAnonymousSessionGuard implements CanActivate {
  constructor(private readonly sessionService: AnonymousSessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithSession>();
    const cookies = (req.cookies ?? {}) as Record<string, unknown>;
    const rawToken = typeof cookies[SESSION_COOKIE_NAME] === 'string' ? cookies[SESSION_COOKIE_NAME] : undefined;

    if (rawToken) {
      const session = await this.sessionService.validateRawToken(rawToken);
      if (session) {
        req.anonymousSession = session;
      }
    }

    return true;
  }
}
