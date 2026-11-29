import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replaceAll('-', '+').replaceAll('_', '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly http = inject(HttpClient);

  readonly supported = signal(
    typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window,
  );
  readonly permission = signal<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default',
  );
  readonly subscribed = signal(false);
  readonly promptVisible = signal(false);
  readonly busy = signal(false);

  async refreshStatus(): Promise<void> {
    if (!this.supported()) {
      return;
    }
    this.permission.set(Notification.permission);
    try {
      const status = await firstValueFrom(
        this.http.get<{ activeCount: number }>('/api/notifications/push-subscriptions/status'),
      );
      this.subscribed.set(status.activeCount > 0 && Notification.permission === 'granted');
    } catch {
      // Ignore quietly if session not initialized yet
    }
  }

  /**
   * Only invite the user to enable browser push notifications AFTER a meaningful interaction
   * (writing a letter, requesting kindness, asking a question, or replying). Never on page load.
   */
  offerAfterInteraction(): void {
    if (!this.supported()) {
      return;
    }
    const dismissed =
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('knd_push_dismissed') === '1';
    if (dismissed || this.subscribed() || Notification.permission !== 'default') {
      return;
    }
    this.promptVisible.set(true);
  }

  dismissPrompt(): void {
    this.promptVisible.set(false);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('knd_push_dismissed', '1');
    }
  }

  async enableNotifications(): Promise<{ enabled: boolean; reason?: string }> {
    if (!this.supported()) {
      return { enabled: false, reason: 'Browser push notifications are not supported here.' };
    }

    this.busy.set(true);
    try {
      const perm = await Notification.requestPermission();
      this.permission.set(perm);
      this.promptVisible.set(false);

      if (perm !== 'granted') {
        return {
          enabled: false,
          reason:
            'Notifications were declined. Your messages remain safely accessible in your anonymous inbox.',
        };
      }

      const vapid = await firstValueFrom(
        this.http.get<{ publicKey: string | null; enabled: boolean }>(
          '/api/notifications/vapid-public-key',
        ),
      );
      if (!vapid.enabled || !vapid.publicKey) {
        return {
          enabled: false,
          reason: 'Browser push is not configured on this server; your inbox stays active.',
        };
      }

      const registration = await navigator.serviceWorker.register('/sw-push.js');
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
        });
      }

      const json = subscription.toJSON();
      const p256dh = json.keys?.['p256dh'];
      const auth = json.keys?.['auth'];
      if (!subscription.endpoint || !p256dh || !auth) {
        return { enabled: false, reason: 'Browser could not issue push encryption keys.' };
      }

      await firstValueFrom(
        this.http.post('/api/notifications/push-subscriptions', {
          endpoint: subscription.endpoint,
          keys: { p256dh, auth },
        }),
      );

      this.subscribed.set(true);
      return { enabled: true };
    } catch {
      return {
        enabled: false,
        reason:
          'Could not subscribe this browser to Web Push. In-app and persistent inbox notifications remain active.',
      };
    } finally {
      this.busy.set(false);
    }
  }

  async disableNotifications(): Promise<void> {
    if (!this.supported()) {
      return;
    }
    this.busy.set(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw-push.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await firstValueFrom(
          this.http.delete('/api/notifications/push-subscriptions', {
            body: { endpoint: sub.endpoint },
          }),
        );
        await sub.unsubscribe();
      }
      this.subscribed.set(false);
    } finally {
      this.busy.set(false);
    }
  }
}
