import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AnonymousSessionModule } from './anonymous-session/anonymous-session.module.js';
import { WallController } from './perspectives/wall.controller.js';
import { AppController } from './app.controller.js';
import { BlocksModule } from './blocks/blocks.module.js';
import { ConversationsModule } from './conversations/conversations.module.js';
import { InboxModule } from './inbox/inbox.module.js';
import { KindnessModule } from './kindness/kindness.module.js';
import { LettersModule } from './letters/letters.module.js';
import { ModerationModule } from './moderation/moderation.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PerspectivesModule } from './perspectives/perspectives.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReportsModule } from './reports/reports.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'kindout-backend',
    }),
    PrismaModule,
    AnonymousSessionModule,
    ModerationModule,
    BlocksModule,
    ReportsModule,
    NotificationsModule,
    InboxModule,
    LettersModule,
    KindnessModule,
    PerspectivesModule,
    ConversationsModule,
  ],
  controllers: [AppController, WallController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
