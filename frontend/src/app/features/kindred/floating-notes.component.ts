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

@Component({
  selector: 'kd-floating-notes',
  standalone: true,
  template: `
    <div class="k-notes" #field [class.is-in]="entered()">
      <div class="k-notes__center"><ng-content /></div>
      @for (note of notes; track note.text; let i = $index) {
        <article class="k-note k-note--{{ (i % 5) + 1 }}" [style.--i]="i">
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
  private observer: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    // One entrance when the block first scrolls into view; nothing keeps moving after that.
    this.observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        this.zone.run(() => this.entered.set(true));
        this.observer?.disconnect();
      },
      { threshold: 0.15 },
    );
    this.observer.observe(this.field().nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
