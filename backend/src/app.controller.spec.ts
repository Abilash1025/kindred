import { describe, expect, it, vi } from 'vitest';
import { AppController } from './app.controller.js';
import type { PrismaService } from './prisma/prisma.service.js';

describe('AppController', () => {
  it('returns health ok when database responds', async () => {
    const prismaMock = {
      $queryRaw: vi.fn().mockResolvedValue([1]),
    } as unknown as PrismaService;

    const controller = new AppController(prismaMock);
    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('kindred-api');
    expect(result.database).toBe('connected');
    expect(typeof result.timestamp).toBe('string');
  });

  it('exposes platform metadata countries and categories', () => {
    const prismaMock = {} as PrismaService;
    const controller = new AppController(prismaMock);
    const meta = controller.getMetadata();

    expect(meta.countries.some((c) => c.code === 'ANY')).toBe(true);
    expect(meta.letterCategories.length).toBeGreaterThanOrEqual(6);
    expect(meta.kindnessCategories.map((c) => c.code)).toContain('DIFFICULT_DAY');
    expect(meta.perspectiveCategories.map((c) => c.code)).toContain('CULTURE');
  });
});
