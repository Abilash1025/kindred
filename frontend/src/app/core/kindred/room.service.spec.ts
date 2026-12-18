import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RoomService } from './room.service';

describe('RoomService', () => {
  let room: RoomService;
  let navigateByUrl: jasmine.Spy;

  beforeEach(() => {
    navigateByUrl = jasmine.createSpy('navigateByUrl').and.resolveTo(true);
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { navigateByUrl } }],
    });
    room = TestBed.inject(RoomService);
  });

  it('navigates to the canonical URL for a tab', () => {
    room.go('world');
    expect(navigateByUrl).toHaveBeenCalledWith('/perspectives', { replaceUrl: false });
  });

  it('remembers the letters sub-view when switching back to the letters tab', () => {
    room.applyRoute({ tab: 'letters', sub: 'give', sheet: false, focusAsk: false });
    room.go('letters', undefined, { replace: true });
    expect(navigateByUrl).toHaveBeenCalledWith('/kindness/give', { replaceUrl: true });
  });

  it('applies route data without touching the sub-view for other tabs', () => {
    room.applyRoute({ tab: 'letters', sub: 'write', sheet: false, focusAsk: false });
    room.applyRoute({ tab: 'world', sub: 'read', sheet: false, focusAsk: true });
    expect(room.tab()).toBe('world');
    expect(room.sub()).toBe('write');
    expect(room.focusAsk()).toBeTrue();
  });

  it('reports a scroll request exactly once', () => {
    room.go('mailbox', undefined, { scroll: true });
    expect(room.consumeScroll()).toBeTrue();
    expect(room.consumeScroll()).toBeFalse();
  });

  it('opens and closes the composer with an optional kind', () => {
    room.openCompose('question');
    expect(room.composeOpen()).toBeTrue();
    expect(room.composeKind()).toBe('question');
    room.closeCompose();
    expect(room.composeOpen()).toBeFalse();
  });

  it('opens the reader and steps the composer aside', () => {
    room.openCompose('note');
    room.openSee();
    expect(room.seeOpen()).toBeTrue();
    expect(room.composeOpen()).toBeFalse();
    room.openCompose();
    expect(room.seeOpen()).toBeFalse();
    expect(room.composeOpen()).toBeTrue();
  });
});
