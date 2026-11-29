import type { Data } from '@angular/router';

export type RoomTab = 'wall' | 'letters' | 'world' | 'mailbox';
export type LettersSub = 'read' | 'write' | 'ask' | 'give';

export const ROOM_TABS: readonly RoomTab[] = ['wall', 'letters', 'world', 'mailbox'];
export const LETTERS_SUBS: readonly LettersSub[] = ['read', 'write', 'ask', 'give'];

/** What a route under the one-page shell asks the page to show. */
export interface RoomRouteData {
  tab: RoomTab;
  sub: LettersSub;
  /** The route renders its component in the sheet over the page. */
  sheet: boolean;
  /** Focus the "ask the world" bar once the World tab is visible. */
  focusAsk: boolean;
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`);
}

export function isRoomTab(value: unknown): value is RoomTab {
  return typeof value === 'string' && (ROOM_TABS as readonly string[]).includes(value);
}

export function isLettersSub(value: unknown): value is LettersSub {
  return typeof value === 'string' && (LETTERS_SUBS as readonly string[]).includes(value);
}

export function readRoomData(data: Data): RoomRouteData {
  return {
    tab: isRoomTab(data['tab']) ? data['tab'] : 'wall',
    sub: isLettersSub(data['sub']) ? data['sub'] : 'read',
    sheet: data['sheet'] === true,
    focusAsk: data['focusAsk'] === true,
  };
}

/** Canonical URL for a tab (and sub-view), so tabs stay shareable and old links keep working. */
export function roomPath(tab: RoomTab, sub: LettersSub = 'read'): string {
  switch (tab) {
    case 'wall':
      return '/';
    case 'letters':
      return lettersPath(sub);
    case 'world':
      return '/perspectives';
    case 'mailbox':
      return '/inbox';
    default:
      return assertNever(tab);
  }
}

function lettersPath(sub: LettersSub): string {
  switch (sub) {
    case 'read':
      return '/letters';
    case 'write':
      return '/letters/write';
    case 'ask':
      return '/kindness/request';
    case 'give':
      return '/kindness/give';
    default:
      return assertNever(sub);
  }
}
