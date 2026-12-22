import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PerspectiveCategory } from '@prisma/client';
import { IsArray, ArrayMinSize, ArrayMaxSize, IsBoolean, IsEnum, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { VALID_COUNTRY_CODES } from '../../common/constants/countries.js';
import { PageQueryDto } from '../../common/dto/page-query.dto.js';

const COUNTRY_LIST = Array.from(VALID_COUNTRY_CODES);
const ORIGIN_COUNTRIES = COUNTRY_LIST.filter((c) => c !== 'ANY');

export class ListQuestionsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: PerspectiveCategory })
  @IsOptional()
  @IsEnum(PerspectiveCategory)
  category?: PerspectiveCategory;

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

export class CreateQuestionDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each:true })
  @Length(1,80,{ each:true })
  options?: string[];

  @IsOptional()
  @IsBoolean()
  multiple?: boolean;

  @ApiProperty({ maxLength: 180 })
  @IsString()
  @Length(8, 180)
  title!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  context?: string;

  @ApiProperty({ enum: PerspectiveCategory })
  @IsEnum(PerspectiveCategory)
  category!: PerspectiveCategory;

  @ApiPropertyOptional({ example: 'ANY' })
  @IsOptional()
  @IsString()
  @IsIn(COUNTRY_LIST)
  countryPreference?: string;

  @ApiPropertyOptional({ example: 'PT' })
  @IsOptional()
  @IsString()
  @IsIn([...ORIGIN_COUNTRIES, ''])
  originCountry?: string;
}

export class CreateAnswerDto {
  @ApiProperty({ maxLength: 3500 })
  @IsString()
  @Length(12, 3500)
  content!: string;

  @ApiPropertyOptional({ example: 'JP' })
  @IsOptional()
  @IsString()
  @IsIn([...ORIGIN_COUNTRIES, ''])
  authorCountry?: string;
}

export class AppreciateAnswerDto {
  @ApiPropertyOptional({ maxLength: 240 })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  note?: string;
}
