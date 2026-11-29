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

interface FloatingNote {
  text: string;
  from: string;
  x: number;
  y: number;
  r: number;
  depth: number;
}

/** Hand-placed around the centre copy (percent of the field). */
const NOTES: readonly FloatingNote[] = [
  { text: 'Drink some water. Then be proud of one thing.', from: 'a student in Pune', x: 20, y: 8, r: -4, depth: 0.4 },
  { text: 'Even the moon has phases. You’re fine.', from: 'Helsinki', x: 64, y: 6, r: 3, depth: 0.7 },
  { text: 'You don’t have to earn being cared for.', from: 'Buenos Aires', x: 4, y: 34, r: 2, depth: 1 },
  { text: 'You are allowed to rest before you’re finished.', from: 'somewhere in Seoul', x: 82, y: 30, r: -3, depth: 0.4 },
  { text: 'Slow progress is still a direction.', from: 'a retired teacher', x: 6, y: 66, r: -2, depth: 0.7 },
  { text: 'Your first try counts. It always counted.', from: 'a night shift nurse', x: 83, y: 66, r: 3, depth: 1 },
  { text: 'Somebody is glad you were born. I’m one of them.', from: 'Montréal', x: 25, y: 86, r: 2, depth: 0.4 },
  { text: 'The plants you keep alive say a lot about you.', from: 'a stranger in Lagos', x: 62, y: 88, r: -3, depth: 0.7 },
];

@Component({
  selector: 'kd-floating-notes',
  standalone: true,
  template: `
    <div class="k-notes" #field [class.is-in]="entered()">
      <div class="k-notes__center"><ng-content /></div>
      @for (note of notes; track note.text; let i = $index) {
        <article
          class="k-note k-note--{{ (i % 5) + 1 }}"
          [style.--x.%]="note.x"
          [style.--y.%]="note.y"
          [style.--r.deg]="note.r"
          [style.--depth]="note.depth"
          [style.--i]="i"
        >
          <p>{{ note.text }}</p>
          <small>— {{ note.from }}</small>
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
  private cleanups: Array<() => void> = [];

  ngAfterViewInit(): void {
    const el = this.field().nativeElement;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) this.zone.run(() => this.entered.set(true));
        el.classList.toggle('is-drifting', entry.isIntersecting);
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    this.cleanups.push(() => io.disconnect());

    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    this.zone.runOutsideAngular(() => {
      let frame = 0;
      const onMove = (event: PointerEvent) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const rect = el.getBoundingClientRect();
          el.style.setProperty('--px', String((event.clientX - rect.left) / rect.width - 0.5));
        });
      };
      el.addEventListener('pointermove', onMove);
      this.cleanups.push(() => {
        cancelAnimationFrame(frame);
        el.removeEventListener('pointermove', onMove);
      });
    });
  }

  ngOnDestroy(): void {
    this.cleanups.forEach((fn) => fn());
  }
}
