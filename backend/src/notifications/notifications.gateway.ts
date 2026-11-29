import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AnonymousSessionService } from '../anonymous-session/anonymous-session.service.js';
import { SESSION_COOKIE_NAME } from '../common/constants/cookies.js';

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

@WebSocketGateway({
  namespace: '/ws',
  cors: {
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:4200',
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(
    private readonly sessionService: AnonymousSessionService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const originHeader = client.handshake.headers.origin;
    const allowedOrigin =
      this.configService.get<string>('FRONTEND_ORIGIN') || 'http://localhost:4200';
    if (originHeader && originHeader !== allowedOrigin) {
      this.logger.warn(`Rejected Socket.IO connection from unexpected origin: ${originHeader}`);
      client.disconnect(true);
      return;
    }

    const cookies = parseCookieHeader(client.handshake.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    const session = await this.sessionService.validateRawToken(rawToken);
    if (!session) {
      client.disconnect(true);
      return;
    }

    client.data.anonymousUserId = session.anonymousUserId;
    await client.join(this.userRoom(session.anonymousUserId));
  }

  handleDisconnect(_client: Socket): void {
    // Room membership is cleaned up automatically by Socket.IO
  }

  private userRoom(anonymousUserId: number): string {
    return `user:${anonymousUserId}`;
  }

  emitNotification(anonymousUserId: number, payload: Record<string, unknown>): void {
    if (!this.server) {
      return;
    }
    this.server.to(this.userRoom(anonymousUserId)).emit('kindred:notification', payload);
  }

  emitUnreadCount(anonymousUserId: number, unreadCount: number): void {
    if (!this.server) {
      return;
    }
    this.server.to(this.userRoom(anonymousUserId)).emit('kindred:unread-count', { unreadCount });
  }

  emitConversationEvent(
    anonymousUserId: number,
    event: 'message' | 'status',
    payload: Record<string, unknown>,
  ): void {
    if (!this.server) {
      return;
    }
    this.server.to(this.userRoom(anonymousUserId)).emit(`kindred:conversation-${event}`, payload);
  }
}
