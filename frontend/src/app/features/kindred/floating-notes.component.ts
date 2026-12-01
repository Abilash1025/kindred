import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { gsap } from 'gsap';

interface FloatingNote {
  text: string;
  from: string;
}

/** Notes sit in an aligned grid around the centre copy; CSS decides columns and rows. */
const NOTES: readonly FloatingNote[] = [
  { text: 'Drink some water. Then be proud of one thing.', from: 'a student in Pune' },
  { text: 'Even the moon has phases. You’re fine.', from: 'Helsinki' },
  { text: 'You don’t have to earn being cared for.', from: 'Buenos Aires' },
  { text: 'You are allowed to rest before you’re finished.', from: 'somewhere in Seoul' },
  { text: 'Slow progress is still a direction.', from: 'a retired teacher' },
  { text: 'Your first try counts. It always counted.', from: 'a night shift nurse' },
  { text: 'Somebody is glad you were born. I’m one of them.', from: 'Montréal' },
  { text: 'The plants you keep alive say a lot about you.', from: 'a stranger in Lagos' },
];

/** How far (px) a note leans toward the pointer; deeper notes move more. */
const PARALLAX_PX = 14;

@Component({
  selector: 'kd-floating-notes',
  standalone: true,
  template: `
    <div class="k-notes" #field [class.is-in]="entered()">
      <div class="k-notes__center"><ng-content /></div>
      @for (note of notes; track note.text; let i = $index) {
        <article class="k-note k-note--{{ (i % 5) + 1 }}" [style.--i]="i">
          <div class="k-note__in">
            <span class="k-note__tape" aria-hidden="true"></span>
            <p>{{ note.text }}</p>
            <small>— {{ note.from }}</small>
          </div>
        </article>
      }
    </div>
  `,
})
export class FloatingNotesComponent implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly field = viewChild.required<ElementRef<HTMLElement>>('field');

  readonly notes = NOTES;
  readonly entered = signal(false);

  private observer: IntersectionObserver | null = null;
  private ctx: gsap.Context | null = null;
  private teardown: Array<() => void> = [];

  ngAfterViewInit(): void {
    const root = this.field().nativeElement;
    // One entrance when the block first scrolls into view; the idle float starts after it.
    this.observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        this.zone.run(() => this.entered.set(true));
        this.observer?.disconnect();
        this.zone.runOutsideAngular(() => this.startMotion(root));
      },
      { threshold: 0.15 },
    );
    this.observer.observe(root);
  }

  /** A slow bob per note, a pointer lean for depth, and a lift on hover. Skipped for reduced motion. */
  private startMotion(root: HTMLElement): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const inners = Array.from(root.querySelectorAll<HTMLElement>('.k-note__in'));
    if (inners.length === 0) return;

    this.ctx = gsap.context(() => {
      inners.forEach((el, i) => {
        gsap.to(el, {
          y: i % 2 === 0 ? -9 : 9,
          rotation: i % 2 === 0 ? 0.9 : -0.9,
          duration: 3.2 + (i % 4) * 0.55,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          delay: 0.9 + i * 0.12,
        });
      });
    }, root);

    // Lean toward the pointer on fine pointers only; touch screens keep the calm bob.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const moves = inners.map((el, i) => ({
        x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' }),
        depth: 0.5 + (i % 3) * 0.3,
      }));
      const onMove = (e: PointerEvent): void => {
        const box = root.getBoundingClientRect();
        const dx = ((e.clientX - box.left) / box.width - 0.5) * 2;
        moves.forEach((m) => m.x(dx * PARALLAX_PX * m.depth));
      };
      const onLeave = (): void => moves.forEach((m) => m.x(0));
      root.addEventListener('pointermove', onMove);
      root.addEventListener('pointerleave', onLeave);
      this.teardown.push(
        () => root.removeEventListener('pointermove', onMove),
        () => root.removeEventListener('pointerleave', onLeave),
      );

      inners.forEach((el) => {
        const lift = (to: number): void => {
          gsap.to(el, { scale: to, duration: 0.35, ease: 'back.out(2)', overwrite: 'auto' });
        };
        const enter = (): void => lift(1.06);
        const leave = (): void => lift(1);
        el.addEventListener('pointerenter', enter);
        el.addEventListener('pointerleave', leave);
        this.teardown.push(
          () => el.removeEventListener('pointerenter', enter),
          () => el.removeEventListener('pointerleave', leave),
        );
      });
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.teardown.forEach((fn) => fn());
    this.teardown = [];
    this.ctx?.revert();
  }
}
