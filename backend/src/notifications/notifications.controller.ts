import { Body, Controller, Delete, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type ActiveAnonymousSession,
  CurrentSession,
} from '../common/decorators/current-session.decorator.js';
import { AnonymousSessionGuard } from '../common/guards/anonymous-session.guard.js';
import { CsrfGuard } from '../common/guards/csrf.guard.js';
import {
  RegisterPushSubscriptionDto,
  UnregisterPushSubscriptionDto,
} from './dto/push-subscription.dto.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('Notifications & Web Push')
@Controller('api/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'Retrieve public VAPID key for optional Web Push registration' })
  getVapidPublicKey() {
    return this.notificationsService.getVapidPublicKey();
  }

  @Get('push-subscriptions/status')
  @UseGuards(AnonymousSessionGuard)
  @ApiOperation({ summary: 'Get active Web Push subscription count for the current anonymous user' })
  getPushStatus(@CurrentSession() session: ActiveAnonymousSession) {
    return this.notificationsService.getSubscriptionCount(session);
  }

  @Post('push-subscriptions')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @ApiOperation({ summary: 'Register a browser Web Push subscription for the current anonymous session' })
  registerPushSubscription(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: RegisterPushSubscriptionDto,
    @Req() req: Request,
  ) {
    return this.notificationsService.registerPushSubscription(
      session,
      dto,
      req.get('user-agent'),
    );
  }

  @Delete('push-subscriptions')
  @UseGuards(AnonymousSessionGuard, CsrfGuard)
  @ApiOperation({ summary: 'Disable a browser Web Push subscription for the current anonymous session' })
  unregisterPushSubscription(
    @CurrentSession() session: ActiveAnonymousSession,
    @Body() dto: UnregisterPushSubscriptionDto,
  ) {
    return this.notificationsService.unregisterPushSubscription(session, dto.endpoint);
  }
}
