import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { KindnessAppreciation, KindnessCategory } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

export class RequestKindnessDto {
  @ApiProperty({ enum: KindnessCategory })
  @IsEnum(KindnessCategory)
  category!: KindnessCategory;

  @ApiPropertyOptional({ maxLength: 400 })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  promptNote?: string;
}

export class GiveKindnessDto {
  @ApiProperty({ enum: KindnessCategory })
  @IsEnum(KindnessCategory)
  category!: KindnessCategory;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(10, 2000)
  content!: string;

  @ApiPropertyOptional({
    description: 'Optional public UUID of an open KindnessRequest to respond to directly',
  })
  @IsOptional()
  @IsUUID()
  requestPublicId?: string;
}

export class AppreciateKindnessDto {
  @ApiProperty({ enum: KindnessAppreciation })
  @IsEnum(KindnessAppreciation)
  appreciationType!: KindnessAppreciation;
}
