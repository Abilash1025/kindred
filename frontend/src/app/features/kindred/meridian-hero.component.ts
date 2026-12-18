import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  ViewEncapsulation,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowRight, LucideKeyRound } from '@lucide/angular';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';
import { type HeroCard, clip } from '../../core/kindred/hero-cards';
import { assertNever } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { letterToCard, questionToCard, requestToCard } from '../../core/kindred/wall-cards';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';

/** A label on the right-hand ribbon: a kind word, or a real letter or kindness note from the wall. */
interface FlyNote {
  key: string;
  text: string;
  kind: 'word' | 'letter' | 'question' | 'request' | 'envelope';
  id: string | null;
  category?: string;
  promptNote?: string | null;
}

interface Quote {
  text: string;
  from: string;
}

@Component({
  selector: 'kd-meridian-hero',
  standalone: true,
  imports: [RouterLink, LucideKeyRound, LucideArrowRight],
  templateUrl: './meridian-hero.component.html',
  styleUrl: './meridian-hero.component.css',
  encapsulation: ViewEncapsulation.None,
})
export class MeridianHeroComponent implements AfterViewInit {
  private readonly router = inject(Router);
  private readonly room = inject(RoomService);
  private readonly envelopes = inject(EnvelopeSurpriseService);
  private readonly api = inject(KindredApiService);
  private readonly meta = inject(MetadataService);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  readonly words = input.required<readonly string[]>();
  /** Opens one of the four rooms through the page, so Close can go back. */
  readonly openRoom = output<string>();
  /** Scrolls to the wall, or opens the whole wall on a phone. */
  readonly openWall = output<void>();

  private readonly quotes = signal<readonly Quote[]>([
    { text: 'You don’t have to earn care.', from: 'a stranger' },
  ]);
  private readonly quoteAt = signal(0);
  readonly given = signal<{ letters: number; kindness: number; questions: number } | null>(null);
  private readonly letterItems = signal<FlyNote[]>([]);
  private readonly kindItems = signal<FlyNote[]>([]);
  readonly ribbon = computed(() =>
    this.weave(this.letterItems().length > 0 ? this.letterItems() : this.wordNotes(this.words()).slice(0, 8), this.kindItems(), 'a'),
  );
  readonly ribbonBack = computed(() =>
    this.weave(this.kindItems().length > 0 ? this.kindItems() : this.wordNotes(this.words()).slice(8, 16), this.letterItems(), 'b'),
  );

  private readonly mbEl = viewChild.required<ElementRef<HTMLElement>>('mb');
  private heroCards: HeroCard[] = [];
  private quoteTimer = 0;
  private envTimer = 0;
  private liveEnv = 0;
  private reduced = false;

  ngAfterViewInit(): void {
    this.quoteTimer = window.setInterval(() => {
      if (this.quotes().length < 2) return;
      this.quoteAt.update((n) => (n + 1) % this.quotes().length);
    }, 5600);

    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!this.reduced) {
      this.zone.runOutsideAngular(() => {
        this.envTimer = window.setInterval(this.spawnEnvelope, 1800);
        window.setTimeout(this.spawnEnvelope, 700);
      });
    }
    void this.loadWall();
    void this.loadGiven();

    this.destroyRef.onDestroy(() => {
      window.clearInterval(this.quoteTimer);
      window.clearInterval(this.envTimer);
    });
  }

  /** A running label opens the real letter, question, or kindness request it came from. */
  openNote(note: FlyNote): void {
    switch (note.kind) {
      case 'word':
      case 'envelope':
        this.envelopes.open(this.heroCards);
        return;
      case 'letter':
        if (note.id) void this.router.navigate(['/letters', note.id]);
        return;
      case 'question':
        if (note.id) void this.router.navigate(['/perspectives', note.id]);
        return;
      case 'request':
        if (note.id) {
          this.room.openRequest({
            publicId: note.id,
            category: note.category ?? 'comfort',
            promptNote: note.promptNote ?? null,
          });
        }
        return;
      default:
        assertNever(note.kind);
    }
  }

  private wordNotes(words: readonly string[]): FlyNote[] {
    return words.slice(0, 12).map((text, i) => ({ key: `w-${i}-${text}`, text, kind: 'word', id: null }));
  }

  private async loadGiven(): Promise<void> {
    try {
      this.given.set(await this.api.getGiven());
    } catch (err) {
      console.warn('[kindred] meridian hero: given counts unavailable', err);
    }
  }

  private async loadWall(): Promise<void> {
    try {
      await this.meta.load().catch(() => null);
      const [letters, questions, summary] = await Promise.all([
        this.api.listPublicLetters({ limit: 16 }),
        this.api.listQuestions({ limit: 8 }),
        this.api.getKindnessSummary().catch(() => null),
      ]);
      const cards: HeroCard[] = [
        ...letters.map((letter) => letterToCard(this.meta, letter)),
        ...questions.map((question) => questionToCard(this.meta, question)),
        ...(summary?.openRequests ?? []).slice(0, 8).map((request) => requestToCard(this.meta, request)),
      ];
      this.heroCards = cards;
      const letterCards = cards.filter((card): card is Extract<HeroCard, { kind: 'letter' }> => card.kind === 'letter');

      const quotes = letterCards.slice(0, 4).map((card) => ({
        text: card.excerpt || card.title,
        from: card.place || 'a stranger',
      }));
      if (quotes.length > 0) {
        this.quotes.set(quotes);
        this.quoteAt.set(0);
      }

      this.letterItems.set(
        letterCards.slice(0, 12).map((card) => ({ key: `l-${card.id}`, text: clip(card.title, 42), kind: 'letter' as const, id: card.id })),
      );
      this.kindItems.set(
        cards
          .filter((card): card is Extract<HeroCard, { kind: 'request' }> => card.kind === 'request')
          .slice(0, 12)
          .map((card) => ({
            key: `r-${card.id}`,
            text: clip(card.note, 42),
            kind: 'request' as const,
            id: card.id,
            category: card.category,
            promptNote: card.promptNote,
          })),
      );
    } catch (err) {
      console.warn('[kindred] meridian hero: wall unavailable, showing kind words only', err);
    }
  }

  /** Letters, kindness notes, and a surprise envelope, repeated so the row can scroll. */
  private weave(primary: readonly FlyNote[], secondary: readonly FlyNote[], lane: string): FlyNote[] {
    const out: FlyNote[] = [];
    const count = Math.max(primary.length, secondary.length, 4);
    for (let i = 0; i < count; i++) {
      const main = primary[i % Math.max(primary.length, 1)];
      if (main) out.push({ ...main, key: `${lane}-${main.key}-${i}` });
      if (i % 2 === 0) {
        out.push({ key: `${lane}-env-${i}`, text: 'Surprise letter', kind: 'envelope', id: null });
      }
      const other = secondary[i];
      if (other) out.push({ ...other, key: `${lane}-${other.key}-x${i}` });
    }
    return [...out, ...out.map((item, i) => ({ ...item, key: `${item.key}-dup${i}` }))];
  }

  /** A small envelope drops into the post box and opens the letter peek. */
  private readonly spawnEnvelope = (): void => {
    const mb = this.mbEl()?.nativeElement;
    if (!mb || document.hidden || this.liveEnv >= 5) return;
    this.liveEnv += 1;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'mh-env';
    el.setAttribute('aria-label', 'Open a surprise letter');
    el.innerHTML =
      '<svg viewBox="0 0 56 38" aria-hidden="true"><rect x="1" y="7" width="54" height="29" rx="3" fill="#fff6f8" stroke="#e7a8ba" stroke-width="1.4"/><path d="M2 9 L28 22 L54 9" fill="none" stroke="#e7a8ba" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    mb.appendChild(el);
    const w = mb.clientWidth;
    const h = mb.clientHeight;
    const landX = w * 0.5 - 20;
    const startX = landX + (Math.random() - 0.5) * w * 0.7;
    const slot = h * 0.26;
    const tilt = (Math.random() * 2 - 1) * 18;
    const anim = el.animate(
      [
        { transform: `translate(${startX}px, ${-h * 0.7}px) rotate(${tilt}deg) scale(1)`, opacity: 0, offset: 0 },
        { transform: `translate(${(startX + landX) / 2}px, ${slot * 0.4}px) rotate(${tilt * 0.3}deg) scale(0.92)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${landX}px, ${slot}px) rotate(0deg) scale(0.78)`, opacity: 1, offset: 0.86 },
        { transform: `translate(${landX}px, ${slot + 12}px) scale(0.7)`, opacity: 0, offset: 1 },
      ],
      { duration: 2800, easing: 'cubic-bezier(.45, .05, .55, .95)', fill: 'forwards' },
    );
    const finish = (): void => {
      el.remove();
      this.liveEnv = Math.max(0, this.liveEnv - 1);
    };
    anim.onfinish = finish;
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      anim.cancel();
      finish();
      this.zone.run(() => this.envelopes.open(this.heroCards));
    });
  };
}
