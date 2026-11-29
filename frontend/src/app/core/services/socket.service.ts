import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { io, type Socket } from 'socket.io-client';
import type { ConversationMessageItem, InboxNotificationItem } from '../models/kindred.models';
import { SessionService } from './session.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class SocketService implements OnDestroy {
  private readonly sessionService = inject(SessionService);
  private readonly toastService = inject(ToastService);

  private socket: Socket | null = null;
  readonly connected = signal(false);

  private readonly notificationSubject = new Subject<InboxNotificationItem>();
  readonly notification$ = this.notificationSubject.asObservable();

  private readonly conversationMessageSubject = new Subject<
    ConversationMessageItem & { conversationPublicId: string }
  >();
  readonly conversationMessage$ = this.conversationMessageSubject.asObservable();

  private readonly conversationStatusSubject = new Subject<{
    conversationPublicId: string;
    status: string;
  }>();
  readonly conversationStatus$ = this.conversationStatusSubject.asObservable();

  connect(): void {
    if (this.socket || typeof window === 'undefined') {
      return;
    }

    this.socket = io('/ws', {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    this.socket.on('connect', () => {
      this.connected.set(true);
    });

    this.socket.on('disconnect', () => {
      this.connected.set(false);
    });

    this.socket.on('kindred:notification', (payload: InboxNotificationItem) => {
      this.notificationSubject.next(payload);
      this.toastService.show({
        tone: 'info',
        title: payload.title,
        message: payload.body,
        actionLabel: 'Open',
        actionPath: payload.actionPath,
      });
    });

    this.socket.on('kindred:unread-count', (data: { unreadCount: number }) => {
      if (typeof data?.unreadCount === 'number') {
        this.sessionService.setUnreadCount(data.unreadCount);
      }
    });

    this.socket.on(
      'kindred:conversation-message',
      (payload: ConversationMessageItem & { conversationPublicId: string }) => {
        this.conversationMessageSubject.next(payload);
      },
    );

    this.socket.on(
      'kindred:conversation-status',
      (payload: { conversationPublicId: string; status: string }) => {
        this.conversationStatusSubject.next(payload);
      },
    );
  }

  reconnect(): void {
    this.disconnect();
    this.connect();
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected.set(false);
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
