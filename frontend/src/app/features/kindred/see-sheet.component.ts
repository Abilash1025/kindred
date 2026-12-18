import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  LucideDynamicIcon,
  LucideEarth,
  LucideEye,
  LucideHandHeart,
  LucideMail,
  type LucideIconInput,
} from '@lucide/angular';
import { assertNever } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { OpenKindnessRequestItem, PerspectiveQuestionSummary, PublicLetterSummary } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { SheetComponent } from '../../shared/components/sheet.component';

type SeeKind = 'kindness' | 'letter' | 'question';

const SEE_KINDS: ReadonlyArray<{ id: SeeKind; label: string; hint: string }> = [
  { id: 'kindness', label: 'Kindness', hint: 'Someone asked for a soft word' },
  { id: 'letter', label: 'A letter', hint: 'Pinned on the wall' },
  { id: 'question', label: 'A question', hint: 'Asked of the world' },
];

const KIND_ICONS: Readonly<Record<SeeKind, LucideIconInput>> = {
  kindness: LucideHandHeart,
  letter: LucideMail,
  question: LucideEarth,
};

/**
 * Reads one public kindness, letter, or question in the same window as Leave one.
 * Say something kind already covers asking, so this button only looks.
 */
@Component({
  selector: 'kd-see-sheet',
  standalone: true,
  imports: [SheetComponent, LucideDynamicIcon, LucideEye],
  template: `
    <kd-sheet [open]="room.seeOpen()" label="See one" (closed)="room.closeSee()">
      <div class="wall-box cs see">
        <header class="cs-head">
          <span class="cs-head__mark" aria-hidden="true"><svg lucideEye class="kd-ic" [size]="22"></svg></span>
          <div>
            <h2 class="cs-head__title">See one</h2>
            <p class="cs-head__sub">A kindness, a letter, or a question from the world</p>
          </div>
        </header>

        <div class="cs-field">
          <div class="kd-paper-input wall-box__text see-paper" role="status">
            @if (!ready() || loading()) {
              <p class="see-empty">Gathering a few words…</p>
            } @else if (error()) {
              <p class="see-empty">{{ error() }}</p>
            } @else if (view(); as item) {
              <span class="see-paper__kicker">{{ item.kicker }}</span>
              {{ item.body }}
            } @else {
              <p class="see-empty">{{ emptyLine() }}</p>
            }
          </div>
        </div>

        <p class="wall-box__label">Look at</p>
        <div class="wall-box__kinds" role="group" aria-label="Look at">
          @for (k of kinds; track k.id; let i = $index) {
            <button type="button" class="wall-kind kd-tone-{{ i + 1 }}" [attr.aria-pressed]="kind() === k.id" (click)="choose(k.id)">
              <svg [lucideIcon]="kindIcon(k.id)" class="kd-ic" [size]="26"></svg>
              <strong>{{ k.label }}</strong>
              <span>{{ k.hint }}</span>
            </button>
          }
        </div>

        <div class="cs-send">
          @if (error()) {
            <button type="button" class="kd-btn kd-btn--primary kd-btn--big" (click)="reload()">Try again</button>
          } @else {
            <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="loading() || count() < 2" (click)="another()">
              <svg lucideEye class="kd-ic" [size]="19"></svg> See another
            </button>
          }
        </div>
      </div>
    </kd-sheet>
  `,
})
export class SeeSheetComponent {
  private readonly api = inject(KindredApiService);
  readonly meta = inject(MetadataService);
  readonly room = inject(RoomService);

  readonly kinds = SEE_KINDS;
  readonly kind = signal<SeeKind>('kindness');
  readonly index = signal(0);
  readonly loading = signal(false);
  readonly ready = signal(false);
  readonly error = signal<string | null>(null);
  private readonly started = signal(false);
  private readonly letters = signal<PublicLetterSummary[]>([]);
  private readonly questions = signal<PerspectiveQuestionSummary[]>([]);
  private readonly requests = signal<OpenKindnessRequestItem[]>([]);
  private readonly letterBodies = signal<Readonly<Record<string, string>>>({});

  readonly count = computed(() => this.list().length);

  readonly view = computed(() => {
    const item = this.list()[this.index() % Math.max(this.list().length, 1)];
    if (!item) return null;
    return this.toView(item);
  });

  readonly emptyLine = computed(() => {
    const kind = this.kind();
    switch (kind) {
      case 'kindness':
        return 'No one is asking just now. Leave one, and it can find them.';
      case 'letter':
        return 'No letters on the wall yet.';
      case 'question':
        return 'No questions from the world yet.';
      default:
        return assertNever(kind);
    }
  });

  constructor() {
    effect(() => {
      if (!this.room.seeOpen() || this.started()) return;
      this.started.set(true);
      void this.load();
    });

    effect(() => {
      const item = this.view();
      if (!item || item.kind !== 'letter' || this.letterBodies()[item.id]) return;
      void this.fetchLetter(item.id);
    });
  }

  kindIcon(kind: SeeKind): LucideIconInput {
    return KIND_ICONS[kind];
  }

  choose(kind: SeeKind): void {
    this.kind.set(kind);
    this.index.set(0);
  }

  another(): void {
    const total = this.count();
    if (total < 2) return;
    this.index.update((i) => (i + 1) % total);
  }

  reload(): void {
    this.error.set(null);
    void this.load();
  }

  private list(): Array<
    | { kind: 'kindness'; data: OpenKindnessRequestItem }
    | { kind: 'letter'; data: PublicLetterSummary }
    | { kind: 'question'; data: PerspectiveQuestionSummary }
  > {
    const kind = this.kind();
    switch (kind) {
      case 'kindness':
        return this.requests().map((data) => ({ kind, data }));
      case 'letter':
        return this.letters().map((data) => ({ kind, data }));
      case 'question':
        return this.questions().map((data) => ({ kind, data }));
      default:
        return assertNever(kind);
    }
  }

  private toView(
    item:
      | { kind: 'kindness'; data: OpenKindnessRequestItem }
      | { kind: 'letter'; data: PublicLetterSummary }
      | { kind: 'question'; data: PerspectiveQuestionSummary },
  ): { kind: SeeKind; id: string; kicker: string; body: string } {
    switch (item.kind) {
      case 'kindness':
        return {
          kind: 'kindness',
          id: item.data.publicId,
          kicker: this.meta.kindnessCategoryLabel(item.data.category),
          body: item.data.promptNote?.trim() || 'They didn’t write a note. They just need a kind word today.',
        };
      case 'letter':
        return {
          kind: 'letter',
          id: item.data.publicId,
          kicker: `${this.meta.letterCategoryLabel(item.data.category)} · ${this.meta.countryName(item.data.originCountry)}`,
          body: this.letterBodies()[item.data.publicId] ?? `${item.data.title}\n${item.data.excerpt}…`,
        };
      case 'question':
        return {
          kind: 'question',
          id: item.data.publicId,
          kicker: `${this.meta.perspectiveCategoryLabel(item.data.category)} · ${this.meta.countryName(item.data.originCountry)}`,
          body: item.data.context?.trim() ? `${item.data.title}\n${item.data.context.trim()}` : item.data.title,
        };
      default:
        return assertNever(item);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [letters, questions, summary] = await Promise.all([
        this.api.listPublicLetters({ limit: 12 }),
        this.api.listQuestions({ limit: 12 }),
        this.api.getKindnessSummary(),
      ]);
      this.letters.set(letters);
      this.questions.set(questions);
      this.requests.set(summary.openRequests);
      await this.meta.load().catch(() => null);
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Could not open these just now.'));
    } finally {
      this.loading.set(false);
      this.ready.set(true);
    }
  }

  private async fetchLetter(publicId: string): Promise<void> {
    try {
      const detail = await this.api.getLetterDetail(publicId);
      this.letterBodies.update((current) => ({ ...current, [publicId]: `${detail.title}\n${detail.content}` }));
    } catch (err) {
      console.warn('[kindred] could not open this letter', err);
    }
  }
}
