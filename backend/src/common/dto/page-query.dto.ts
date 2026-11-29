import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 50;

/** Keyset pagination: pass the publicId of the last item you received as `cursor` to get the next page. */
export class PageQueryDto {
  @ApiPropertyOptional({ description: 'publicId of the last item from the previous page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;
}

/** Prisma findMany arguments for a newest-first keyset page. */
export function pageArgs(query: PageQueryDto) {
  return {
    orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }],
    take: query.limit ?? DEFAULT_PAGE_SIZE,
    ...(query.cursor ? { cursor: { publicId: query.cursor }, skip: 1 } : {}),
  };
}
