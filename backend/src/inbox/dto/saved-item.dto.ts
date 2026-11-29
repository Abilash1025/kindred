import { ApiProperty } from '@nestjs/swagger';
import { SavedItemType } from '@prisma/client';
import { IsEnum, IsUUID } from 'class-validator';

export class SaveItemDto {
  @ApiProperty({ enum: SavedItemType })
  @IsEnum(SavedItemType)
  itemType!: SavedItemType;

  @ApiProperty({ description: 'Public UUID of the letter, question, or kindness message' })
  @IsUUID()
  targetPublicId!: string;
}
