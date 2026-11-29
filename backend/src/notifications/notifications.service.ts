import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationType } from '@prisma/client';
import * as webPush from 'web-push';
import { PrismaService } from '../prisma/prisma.service.js';
import { sha256 } from '../common/utils/crypto.util.js';
import type { ActiveAnonymousSession } from '../common/decorators/current-session.decorator.js';
import type { RegisterPushSubscriptionDto } from './dto/push-subscription.dto.js';
import { NotificationsGateway } from './notifications.gateway.js';

export interface NotifyUserParams {
  recipientId: number;
  type: NotificationType;
  title: string;
  body: string;
  actionPath: string;
  referencePublicId?: string | null;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly vapidPublicKey: string;
  private readonly vapidConfigured: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly gateway: NotificationsGateway,
  ) {
    const publicKey = this.configService.get<string>('VAPID_PUBLIC_KEY') || '';
    const privateKey = this.configService.get<string>('VAPID_PRIVATE_KEY') || '';
    const subject =
      this.configService.get<string>('VAPID_SUBJECT') || 'mailto:hello@kindred.local';

    this.vapidPublicKey = publicKey;
    if (publicKey && privateKey) {
      try {
        webPush.setVapidDetails(subject, publicKey, privateKey);
        this.vapidConfigured = true;
      } catch (err) {
        this.logger.warn('Failed to configure Web Push VAPID details.', err);
        this.vapidConfigured = false;
      }
    } else {
      this.vapidConfigured = false;
    }
  }

  getVapidPublicKey(): { publicKey: string | null; enabled: boolean } {
    return {
      publicKey: this.vapidConfigured ? this.vapidPublicKey : null,
      enabled: this.vapidConfigured,
    };
  }

  private assertSafePushEndpoint(endpoint: string): void {
    let parsed: URL;
    try {
      parsed = new URL(endpoint);
    } catch {
      throw new BadRequestException('Invalid push endpoint URL.');
    }
    if (parsed.protocol !== 'https:') {
      throw new BadRequestException('Push endpoints must use HTTPS.');
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.endsWith('.local')
    ) {
      throw new BadRequestException('Private or loopback push endpoints are not permitted.');
    }
  }

  async registerPushSubscription(
    session: ActiveAnonymousSession,
    dto: RegisterPushSubscriptionDto,
    userAgent: string | undefined,
  ) {
    this.assertSafePushEndpoint(dto.endpoint);
    const endpointHash = sha256(dto.endpoint);

    const subscription = await this.prisma.pushSubscription.upsert({
      where: { endpointHash },
      update: {
        anonymousUserId: session.anonymousUserId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: userAgent ? userAgent.slice(0, 250) : null,
        isActive: true,
      },
      create: {
        anonymousUserId: session.anonymousUserId,
        endpoint: dto.endpoint,
        endpointHash,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: userAgent ? userAgent.slice(0, 250) : null,
        isActive: true,
      },
      select: {
        publicId: true,
        isActive: true,
        createdAt: true,
      },
    });

    return {
      subscriptionPublicId: subscription.publicId,
      isActive: subscription.isActive,
      createdAt: subscription.createdAt.toISOString(),
    };
  }

  async unregisterPushSubscription(session: ActiveAnonymousSession, endpoint: string) {
    const endpointHash = sha256(endpoint);
    await this.prisma.pushSubscription.updateMany({
      where: {
        anonymousUserId: session.anonymousUserId,
        endpointHash,
      },
      data: { isActive: false },
    });
    return { unsubscribed: true };
  }

  async getSubscriptionCount(session: ActiveAnonymousSession): Promise<{ activeCount: number }> {
    const activeCount = await this.prisma.pushSubscription.count({
      where: {
        anonymousUserId: session.anonymousUserId,
        isActive: true,
      },
    });
    return { activeCount };
  }

  async notifyUser(params: NotifyUserParams): Promise<void> {
    const notification = await this.prisma.inboxNotification.create({
      data: {
        recipientId: params.recipientId,
        type: params.type,
        title: params.title.slice(0, 140),
        body: params.body.slice(0, 320),
        actionPath: params.actionPath.slice(0, 200),
        referencePublicId: params.referencePublicId ?? null,
      },
      select: {
        publicId: true,
        type: true,
        title: true,
        body: true,
        actionPath: true,
        referencePublicId: true,
        isRead: true,
        createdAt: true,
      },
    });

    const unreadCount = await this.prisma.inboxNotification.count({
      where: {
        recipientId: params.recipientId,
        isRead: false,
      },
    });

    this.gateway.emitNotification(params.recipientId, {
      publicId: notification.publicId,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      actionPath: notification.actionPath,
      referencePublicId: notification.referencePublicId,
      isRead: notification.isRead,
      createdAt: notification.createdAt.toISOString(),
    });
    this.gateway.emitUnreadCount(params.recipientId, unreadCount);

    if (this.vapidConfigured) {
      void this.dispatchWebPush(params.recipientId, {
        title: notification.title,
        body: notification.body,
        url: notification.actionPath,
      });
    }
  }

  private async dispatchWebPush(
    recipientId: number,
    payload: { title: string; body: string; url: string },
  ): Promise<void> {
    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: {
        anonymousUserId: recipientId,
        isActive: true,
      },
      select: {
        id: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });

    if (subscriptions.length === 0) {
      return;
    }

    const serialized = JSON.stringify(payload);

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webPush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            serialized,
          );
        } catch (error: unknown) {
          const statusCode =
            typeof error === 'object' && error !== null && 'statusCode' in error
              ? Number((error as { statusCode: unknown }).statusCode)
              : undefined;
          if (statusCode === 404 || statusCode === 410) {
            await this.prisma.pushSubscription.update({
              where: { id: sub.id },
              data: { isActive: false },
            });
          } else {
            this.logger.debug(`Web push delivery skipped/failed for sub ${sub.id}`);
          }
        }
      }),
    );
  }
}
