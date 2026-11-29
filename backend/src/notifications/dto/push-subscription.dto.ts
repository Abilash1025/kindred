import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class PushSubscriptionKeysDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @Length(40, 180)
  @Matches(/^[A-Za-z0-9\-_+=]+$/)
  p256dh!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @Length(16, 64)
  @Matches(/^[A-Za-z0-9\-_+=]+$/)
  auth!: string;
}

export class RegisterPushSubscriptionDto {
  @ApiProperty({ example: 'https://fcm.googleapis.com/fcm/send/example-token' })
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  @MaxLength(512)
  endpoint!: string;

  @ApiProperty({ type: PushSubscriptionKeysDto })
  @ValidateNested()
  @Type(() => PushSubscriptionKeysDto)
  keys!: PushSubscriptionKeysDto;
}

export class UnregisterPushSubscriptionDto {
  @ApiProperty()
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  @MaxLength(512)
  endpoint!: string;
}

export class PushStatusQueryDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  endpoint?: string;
}
