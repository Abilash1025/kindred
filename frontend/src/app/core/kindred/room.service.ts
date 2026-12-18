import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import type { OpenKindnessRequestItem } from '../models/kindred.models';
import type { ComposeKind } from './compose';
import { type LettersSub, type RoomRouteData, type RoomTab, roomPath } from './room';
import type { WallItem } from './wall';

/** Shared state for the one-page mailroom: active tab, the compose sheet and freshly pinned items. */
@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly router = inject(Router);

  readonly tab = signal<RoomTab>('wall');
  readonly sub = signal<LettersSub>('read');
  readonly focusAsk = signal(false);
  readonly composeOpen = signal(false);
  readonly composeKind = signal<ComposeKind | null>(null);
  /** The “See one” reader: one kindness, letter, or question, in the same window as Leave one. */
  readonly seeOpen = signal(false);

  /** The one kindness request the visitor tapped on the wall; shown alone in its own window. */
  readonly requestOpen = signal<Pick<OpenKindnessRequestItem, 'publicId' | 'category' | 'promptNote'> | null>(null);

  private readonly pinnedSubject = new Subject<WallItem>();
  /** Items the visitor just created that should appear on the wall straight away. */
  readonly pinned$ = this.pinnedSubject.asObservable();

  private scrollRequested = false;

  /** Switches tab (and letters sub-view) through the router so the URL always matches what's on screen. */
  go(tab: RoomTab, sub?: LettersSub, options: { scroll?: boolean; replace?: boolean } = {}): void {
    const nextSub = sub ?? (tab === 'letters' ? this.sub() : 'read');
    this.scrollRequested = options.scroll ?? false;
    void this.router.navigateByUrl(roomPath(tab, nextSub), { replaceUrl: options.replace ?? false });
  }

  applyRoute(data: RoomRouteData): void {
    this.tab.set(data.tab);
    if (data.tab === 'letters') this.sub.set(data.sub);
    this.focusAsk.set(data.focusAsk);
  }

  /** True once after a navigation that asked to bring the mailroom into view. */
  consumeScroll(): boolean {
    const requested = this.scrollRequested;
    this.scrollRequested = false;
    return requested;
  }

  openCompose(kind: ComposeKind | null = null): void {
    this.seeOpen.set(false);
    this.composeKind.set(kind);
    this.composeOpen.set(true);
  }

  closeCompose(): void {
    this.composeOpen.set(false);
  }

  openSee(): void {
    this.composeOpen.set(false);
    this.seeOpen.set(true);
  }

  closeSee(): void {
    this.seeOpen.set(false);
  }

  openRequest(request: Pick<OpenKindnessRequestItem, 'publicId' | 'category' | 'promptNote'>): void {
    this.requestOpen.set(request);
  }

  closeRequest(): void {
    this.requestOpen.set(null);
  }

  pin(item: WallItem): void {
    this.pinnedSubject.next(item);
  }
}
