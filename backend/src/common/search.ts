import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchQueryDto {
  @ApiPropertyOptional({
    example: 'Musanze',
    description: 'Free-text search (case-insensitive); "#12" or "12" also matches request number 12',
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string;
}

/**
 * Builds `$or` conditions matching `q` against the given paths, plus the request number when `q` is one.
 * Returns null when there is nothing to search for.
 */
export function searchConditions(q: string | undefined, paths: string[]): Record<string, unknown>[] | null {
  const text = q?.trim();
  if (!text) return null;
  const like = { $like: `%${text}%` };
  const conditions: Record<string, unknown>[] = paths.map(
    (path) => path.split('.').reduceRight<unknown>((inner, key) => ({ [key]: inner }), like) as Record<string, unknown>,
  );
  const number = /^#?(\d{1,9})$/.exec(text)?.[1];
  if (number) conditions.push({ id: Number(number) });
  return conditions;
}
