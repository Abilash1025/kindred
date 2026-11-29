import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ConversationSourceType } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class RequestConversationDto {
  @ApiProperty({ enum: ConversationSourceType })
  @IsEnum(ConversationSourceType)
  sourceType!: ConversationSourceType;

  @ApiProperty({ description: 'Public UUID of the Letter or PerspectiveQuestion' })
  @IsUUID()
  sourcePublicId!: string;

  @ApiPropertyOptional({
    description: 'Optional public UUID of the specific LetterReply or PerspectiveAnswer',
  })
  @IsOptional()
  @IsUUID()
  targetItemPublicId?: string;
}

export class RespondConversationDto {
  @ApiProperty()
  @IsBoolean()
  accept!: boolean;
}

export class SendConversationMessageDto {
  @ApiProperty({ maxLength: 2500 })
  @IsString()
  @Length(1, 2500)
  content!: string;
}
