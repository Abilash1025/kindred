import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowDown,
  LucideArrowRight,
  LucideCheck,
  LucideEarth,
  LucideHandHeart,
  LucideKeyRound,
  LucideMail,
  LucideShuffle,
} from '@lucide/angular';
import { animate } from 'motion/mini';
import { EnvelopeHeart } from './envelope-heart';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'kd-travel-hero',
  imports: [
    RouterLink,
    LucideShuffle,
    LucideArrowDown,
    LucideArrowRight,
    LucideCheck,
    LucideMail,
    LucideKeyRound,
    LucideEarth,
    LucideHandHeart,
  ],
  templateUrl: './travel-hero.component.html',
  styleUrl: './travel-hero.component.css',
})
export class TravelHeroComponent implements AfterViewInit {
  readonly openRoom = output<string>();
  readonly openWall = output<void>();
  readonly surprise = output<void>();
  readonly selected = signal(1);
  readonly covered = input(false);
  readonly given = signal<{ letters: number; kindness: number; questions: number } | null>(null);
  private readonly session = inject(SessionService);
  readonly unread = computed(() => this.session.session()?.unreadNotifications ?? 0);
  private readonly scene = viewChild.required<ElementRef<HTMLElement>>('scene');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('envelopes');
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(KindredApiService);
  private readonly zone = inject(NgZone);
  private readonly surpriseOverlay = inject(EnvelopeSurpriseService);
  private readonly visible = signal(true);
  private readonly pageHidden = signal(document.hidden);
  readonly reduced = signal(matchMedia('(prefers-reduced-motion: reduce)').matches);
  readonly stopped = computed(
    () =>
      this.reduced() ||
      this.pageHidden() ||
      !this.visible() ||
      this.covered() ||
      !!this.surpriseOverlay.current(),
  );

  readonly destinations = [
    { id: 'letters', name: 'Letters' },
    { id: 'kindness', name: 'Kindness' },
    { id: 'world', name: 'Ask the world' },
    { id: 'mailbox', name: 'Mailbox' },
  ];
  private heart?: EnvelopeHeart;

  constructor() {
    effect(() => {
      const run = !this.stopped();
      this.zone.runOutsideAngular(() => this.heart?.play(run));
    });
  }

  ngAfterViewInit(): void {
    void this.api
      .getGiven()
      .then((counts) => this.given.set(counts))
      .catch(() => this.given.set(null));
    this.zone.runOutsideAngular(() => {
      const scene = this.scene().nativeElement;
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      const controller = new AbortController();
      const signal = controller.signal;
      media.addEventListener('change', () => this.reduced.set(media.matches), { signal });
      document.addEventListener('visibilitychange', () => this.pageHidden.set(document.hidden), {
        signal,
      });
      const observer = new IntersectionObserver(([entry]) =>
        this.visible.set(entry.isIntersecting),
      );
      observer.observe(scene);
      this.heart = new EnvelopeHeart(this.canvas().nativeElement, scene, this.reduced());
      this.heart.play(!this.stopped());
      const entry = this.stopped()
        ? []
        : Array.from(scene.querySelectorAll('.label')).map((el, i) =>
            animate(
              el,
              { opacity: [0, 1], translate: ['0 12px', '0 0'] },
              { duration: 0.42, delay: i * 0.06, ease: [0.2, 0.75, 0.25, 1] },
            ),
          );
      this.destroyRef.onDestroy(() => {
        controller.abort();
        observer.disconnect();
        entry.forEach((animation) => animation.stop());
        this.heart?.destroy();
      });
    });
  }

  highlight(index: number): void {
    this.selected.set(index < 0 ? 1 : index);
    this.heart?.highlight(index);
  }

  scatter(): void {
    this.heart?.scatter();
  }
}
