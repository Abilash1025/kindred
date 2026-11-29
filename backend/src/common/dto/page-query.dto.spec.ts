import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ListLettersQueryDto } from '../../letters/dto/letter.dto.js';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, pageArgs } from './page-query.dto.js';

function validate(plain: Record<string, unknown>) {
  const dto = plainToInstance(ListLettersQueryDto, plain, { enableImplicitConversion: true });
  return validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
}

describe('page-query', () => {
  it('defaults to a newest-first first page', () => {
    expect(pageArgs({})).toEqual({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: DEFAULT_PAGE_SIZE,
    });
  });

  it('continues after the cursor item without repeating it', () => {
    const cursor = '6f1d2b7e-4c1a-4e2b-9d1f-1a2b3c4d5e6f';
    expect(pageArgs({ cursor, limit: 10 })).toMatchObject({
      take: 10,
      cursor: { publicId: cursor },
      skip: 1,
    });
  });

  it('accepts a valid cursor and limit from query strings', () => {
    expect(validate({ cursor: '6f1d2b7e-4c1a-4e2b-9d1f-1a2b3c4d5e6f', limit: '12' })).toHaveLength(0);
  });

  it('rejects oversized limits and malformed cursors', () => {
    expect(validate({ limit: String(MAX_PAGE_SIZE + 1) }).map((e) => e.property)).toContain('limit');
    expect(validate({ limit: '0' }).map((e) => e.property)).toContain('limit');
    expect(validate({ cursor: "1' OR 1=1" }).map((e) => e.property)).toContain('cursor');
  });
});
