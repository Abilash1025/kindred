import { BadRequestException } from '@nestjs/common';
import { ModerationStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ModerationService } from './moderation.service.js';

describe('ModerationService', () => {
  const service = new ModerationService({} as PrismaService);

  it('strips HTML/XSS tags and approves clean human writing', () => {
    const res = service.assessText('<script>alert(1)</script>Hello stranger, wishing you calm.');
    expect(res.sanitizedText).toBe('Hello stranger, wishing you calm.');
    expect(res.moderationStatus).toBe(ModerationStatus.APPROVED);
    expect(res.riskScore).toBe(0);
  });

  it('throws BadRequestException when content is empty after HTML stripping', () => {
    expect(() => service.assessText('<script>bad()</script>   ')).toThrow(BadRequestException);
  });

  it('flags spam patterns for moderation review', () => {
    const res = service.assessText('Hey check free crypto here click here');
    expect(res.moderationStatus).toBe(ModerationStatus.FLAGGED);
    expect(res.riskScore).toBeGreaterThanOrEqual(45);
  });

  it('flags personal contact info when rejectOnPii is enabled', () => {
    const res = service.assessText('Email me at private@example.com right now', {
      rejectOnPii: true,
    });
    expect(res.moderationStatus).toBe(ModerationStatus.FLAGGED);
  });

  it('rejects severe abusive phrasing immediately', () => {
    const res = service.assessText('go die right now');
    expect(res.moderationStatus).toBe(ModerationStatus.REJECTED);
    expect(res.riskScore).toBeGreaterThanOrEqual(80);
  });
});
