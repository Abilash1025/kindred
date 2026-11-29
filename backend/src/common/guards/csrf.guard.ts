import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { Request } from 'express';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../constants/cookies.js';
import type { RequestWithSession } from '../decorators/current-session.decorator.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithSession & Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const session = req.anonymousSession;
    if (!session) {
      return true;
    }

    const headerToken = req.get(CSRF_HEADER_NAME);
    if (!headerToken) {
      throw new ForbiddenException('Missing CSRF verification header.');
    }

    if (!safeStringEqual(headerToken, session.csrfSecret)) {
      throw new ForbiddenException('Invalid CSRF verification token.');
    }

    const cookies = (req.cookies ?? {}) as Record<string, unknown>;
    const cookieToken = cookies[CSRF_COOKIE_NAME];
    if (typeof cookieToken === 'string' && cookieToken.length > 0) {
      if (!safeStringEqual(headerToken, cookieToken)) {
        throw new ForbiddenException('CSRF cookie mismatch.');
      }
    }

    return true;
  }
}
