import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface ActiveAnonymousSession {
  anonymousUserId: number;
  userPublicId: string;
  sessionId: number;
  sessionPublicId: string;
  csrfSecret: string;
  preferredRegion: string | null;
}

export interface RequestWithSession extends Request {
  anonymousSession?: ActiveAnonymousSession;
}

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ActiveAnonymousSession => {
    const req = ctx.switchToHttp().getRequest<RequestWithSession>();
    if (!req.anonymousSession) {
      throw new Error('Anonymous session missing on request.');
    }
    return req.anonymousSession;
  },
);

export const OptionalSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ActiveAnonymousSession | null => {
    const req = ctx.switchToHttp().getRequest<RequestWithSession>();
    return req.anonymousSession ?? null;
  },
);
