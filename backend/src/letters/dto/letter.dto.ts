import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LetterCategory, LetterVisibility } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { VALID_COUNTRY_CODES } from '../../common/constants/countries.js';
import { PageQueryDto } from '../../common/dto/page-query.dto.js';

const COUNTRY_LIST = Array.from(VALID_COUNTRY_CODES);
const ORIGIN_COUNTRIES = COUNTRY_LIST.filter((c) => c !== 'ANY');

export class CreateLetterDto {
  @ApiProperty({ maxLength: 140 })
  @IsString()
  @Length(3, 140)
  title!: string;

  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @Length(20, 5000)
  content!: string;

  @ApiProperty({ enum: LetterCategory })
  @IsEnum(LetterCategory)
  category!: LetterCategory;

  @ApiProperty({ enum: LetterVisibility })
  @IsEnum(LetterVisibility)
  visibility!: LetterVisibility;

  @ApiPropertyOptional({ description: 'Optional target country ISO code or ANY', example: 'ANY' })
  @IsOptional()
  @IsString()
  @IsIn(COUNTRY_LIST)
  countryPreference?: string;

  @ApiPropertyOptional({ description: 'Optional sender country ISO code', example: 'IN' })
  @IsOptional()
  @IsString()
  @IsIn([...ORIGIN_COUNTRIES, ''])
  originCountry?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  allowReplies?: boolean;
}

export class ReceiveLetterDto {
  @ApiPropertyOptional({ enum: LetterCategory })
  @IsOptional()
  @IsEnum(LetterCategory)
  category?: LetterCategory;

  @ApiPropertyOptional({ example: 'ANY' })
  @IsOptional()
  @IsString()
  @IsIn(COUNTRY_LIST)
  countryPreference?: string;

  @ApiPropertyOptional({
    description: 'If queue is currently empty, mark session waiting to receive the next matching letter',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  waitIfEmpty?: boolean;
}

export class ReplyLetterDto {
  @ApiProperty({ maxLength: 3000 })
  @IsString()
  @Length(5, 3000)
  content!: string;

  @ApiPropertyOptional({ description: 'Optional parent reply UUID when replying in a private thread' })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  parentReplyPublicId?: string;
}

export class ListLettersQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: LetterCategory })
  @IsOptional()
  @IsEnum(LetterCategory)
  category?: LetterCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsIn(COUNTRY_LIST)
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
}
