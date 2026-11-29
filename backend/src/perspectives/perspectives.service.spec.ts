import { describe, expect, it, vi } from 'vitest';
import { ModerationStatus } from '@prisma/client';
import type { BlocksService } from '../blocks/blocks.service.js';
import type { ModerationService } from '../moderation/moderation.service.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import { PerspectivesService } from './perspectives.service.js';

function build(groups: { originCountry: string | null; _count: { _all: number } }[], blocked: number[] = []) {
  const groupBy = vi.fn().mockResolvedValue(groups);
  const getExcludedUserIds = vi.fn().mockResolvedValue(blocked);
  const service = new PerspectivesService(
    { perspectiveQuestion: { groupBy } } as unknown as PrismaService,
    {} as ModerationService,
    { getExcludedUserIds } as unknown as BlocksService,
    {} as NotificationsService,
  );
  return { service, groupBy, getExcludedUserIds };
}

describe('PerspectivesService.countQuestionsByCountry', () => {
  it('returns counts biggest first, then by code', async () => {
    const { service } = build([
      { originCountry: 'PT', _count: { _all: 2 } },
      { originCountry: 'KE', _count: { _all: 5 } },
      { originCountry: 'CA', _count: { _all: 2 } },
    ]);

    await expect(service.countQuestionsByCountry(null)).resolves.toEqual([
      { country: 'KE', count: 5 },
      { country: 'CA', count: 2 },
      { country: 'PT', count: 2 },
    ]);
  });

  it('only counts approved, live questions that have an origin', async () => {
    const { service, groupBy } = build([]);

    await service.countQuestionsByCountry(null);

    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['originCountry'],
        where: {
          deletedAt: null,
          moderationStatus: ModerationStatus.APPROVED,
          originCountry: { not: null },
        },
      }),
    );
  });

  it('skips authors the visitor has blocked', async () => {
    const { service, groupBy, getExcludedUserIds } = build([], [7, 9]);
    const session = { anonymousUserId: 3 } as ActiveAnonymousSession;

    await service.countQuestionsByCountry(session);

    expect(getExcludedUserIds).toHaveBeenCalledWith(3);
    expect(groupBy.mock.calls[0][0].where.authorId).toEqual({ notIn: [7, 9] });
  });

  it('never looks up blocks for a visitor without a session', async () => {
    const { service, getExcludedUserIds } = build([]);

    await service.countQuestionsByCountry(null);

    expect(getExcludedUserIds).not.toHaveBeenCalled();
  });

  it('drops groups without a country', async () => {
    const { service } = build([
      { originCountry: null, _count: { _all: 4 } },
      { originCountry: 'IN', _count: { _all: 1 } },
    ]);

    await expect(service.countQuestionsByCountry(null)).resolves.toEqual([{ country: 'IN', count: 1 }]);
  });
});
