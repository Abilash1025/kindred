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

  it('should create the Kindred shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the brand top bar without section links, and the footer', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const bar = compiled.querySelector('header.kd-pill');
    expect(bar?.textContent).toContain('kindred');
    expect(bar?.querySelector('nav')).toBeNull();
    expect(bar?.querySelector('[aria-label^="Open your mailbox"]')).not.toBeNull();
    expect(compiled.querySelector('footer')?.textContent).toContain('Letters for anyone, anywhere.');
  });
});
