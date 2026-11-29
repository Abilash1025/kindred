import { Module } from '@nestjs/common';
import { KindnessController } from './kindness.controller.js';
import { KindnessService } from './kindness.service.js';

@Module({
  controllers: [KindnessController],
  providers: [KindnessService],
})
export class KindnessModule {}
