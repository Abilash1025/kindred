import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('should create the Kindout shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the brand top bar with homepage section links, and the footer', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const bar = compiled.querySelector('header.kd-pill');
    expect(bar?.textContent).toContain('kindout');
    const nav = bar?.querySelector('nav[aria-label="Homepage sections"]');
    expect(nav?.textContent).toContain('Home');
    expect(nav?.textContent).toContain('Wall');
    expect(nav?.textContent).toContain('Journey');
    expect(nav?.textContent).toContain('Kindness');
    expect(bar?.querySelector('[aria-label^="Open your mailbox"]')).not.toBeNull();
    expect(compiled.querySelector('footer')?.textContent).toContain('Letters for anyone, anywhere.');
  });
});
