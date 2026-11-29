import { LETTERS_SUBS, ROOM_TABS, isLettersSub, isRoomTab, readRoomData, roomPath } from './room';

describe('room routing helpers', () => {
  it('maps every tab and letters sub-view to a canonical URL', () => {
    expect(roomPath('wall')).toBe('/');
    expect(roomPath('world')).toBe('/perspectives');
    expect(roomPath('mailbox')).toBe('/inbox');
    expect(roomPath('letters')).toBe('/letters');
    expect(roomPath('letters', 'write')).toBe('/letters/write');
    expect(roomPath('letters', 'ask')).toBe('/kindness/request');
    expect(roomPath('letters', 'give')).toBe('/kindness/give');
  });

  it('gives every tab/sub a distinct URL', () => {
    const paths = new Set<string>();
    for (const tab of ROOM_TABS) {
      if (tab === 'letters') LETTERS_SUBS.forEach((sub) => paths.add(roomPath(tab, sub)));
      else paths.add(roomPath(tab));
    }
    expect(paths.size).toBe(ROOM_TABS.length - 1 + LETTERS_SUBS.length);
  });

  it('reads route data with safe defaults', () => {
    expect(readRoomData({})).toEqual({ tab: 'wall', sub: 'read', sheet: false, focusAsk: false });
    expect(readRoomData({ tab: 'letters', sub: 'give', sheet: true, focusAsk: true })).toEqual({
      tab: 'letters',
      sub: 'give',
      sheet: true,
      focusAsk: true,
    });
  });

  it('ignores unknown tab and sub values instead of trusting them', () => {
    expect(readRoomData({ tab: 'admin', sub: 'drop', sheet: 'yes' })).toEqual({
      tab: 'wall',
      sub: 'read',
      sheet: false,
      focusAsk: false,
    });
    expect(isRoomTab('world')).toBeTrue();
    expect(isRoomTab(3)).toBeFalse();
    expect(isLettersSub('write')).toBeTrue();
    expect(isLettersSub(undefined)).toBeFalse();
  });
});
