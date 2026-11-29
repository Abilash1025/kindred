import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';

/** Adds `.is-in` the first time the element scrolls into view; CSS owns the motion. */
@Directive({
  selector: '[kdReveal]',
  standalone: true,
  host: { class: 'kd-reveal' },
})
export class RevealDirective implements AfterViewInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private io: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    const node = this.el.nativeElement;
    if (typeof IntersectionObserver === 'undefined') {
      node.classList.add('is-in');
      return;
    }
    this.io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        node.classList.add('is-in');
        this.io?.disconnect();
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    );
    this.io.observe(node);
  }

  ngOnDestroy(): void {
    this.io?.disconnect();
  }
}
