import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideDynamicIcon,
  LucideEarth,
  LucideFeather,
  LucideHandHeart,
  LucideLifeBuoy,
  LucideMail,
  LucidePin,
  type LucideIconInput,
} from '@lucide/angular';
import {
  COMPOSE_KINDS,
  type ComposeKind,
  LIMITS,
  guessKind,
  guessTopic,
  splitQuestion,
  titleFromText,
  validateCompose,
} from '../../core/kindred/compose';
import { KINDNESS_ICONS, LETTER_ICONS, TOPIC_ICONS, iconFor } from '../../core/kindred/icons';
import { assertNever } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { letterItem, questionItem, requestItem } from '../../core/kindred/wall';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { CategoryOption } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { CountryPickerComponent } from '../../shared/components/country-picker.component';
import { SheetComponent } from '../../shared/components/sheet.component';
import { QuestionFormat, QuestionFormatComponent } from './question-format.component';

const PROMPTS = [
  'You are allowed to rest before you’re finished…',
  'Today I noticed…',
  'Is it normal to feel…?',
  'Rough week. Could use a little…',
];

const KIND_ICONS: Readonly<Record<ComposeKind, LucideIconInput>> = {
  note: LucideHandHeart,
  letter: LucideMail,
  request: LucideLifeBuoy,
  question: LucideEarth,
};

@Component({
  selector: 'kd-compose-sheet',
  standalone: true,
  imports: [QuestionFormatComponent, FormsModule, CountryPickerComponent, SheetComponent, LucideDynamicIcon, LucideFeather, LucidePin],
  template: `
    <kd-sheet [open]="room.composeOpen()" label="Say something kind" (closed)="room.closeCompose()">
      <div class="wall-box cs">
        <header class="cs-head">
          <span class="cs-head__mark" aria-hidden="true"><svg lucideFeather class="kd-ic" [size]="22"></svg></span>
          <div>
            <h2 class="cs-head__title">Say something kind</h2>
            <p class="cs-head__sub">Anonymous · checked gently before it travels</p>
          </div>
        </header>
        <div class="cs-field">
          <textarea
            class="kd-paper-input wall-box__text"
            rows="4"
            aria-label="What you’d like to say"
            [maxlength]="maxLength()"
            [placeholder]="placeholder()"
            [ngModel]="text()"
            (ngModelChange)="onType($event)"
          ></textarea>
          <span class="cs-count" [class.is-near]="text().length > maxLength() * 0.9">{{ text().length }} / {{ maxLength() }}</span>
        </div>
        <p class="wall-box__label">
          Send it as
          @if (guessed()) {
            <small>— looks like {{ kindLabel(kind()).toLowerCase() }}</small>
          }
        </p>
        <div class="wall-box__kinds" role="group" aria-label="Send it as">
          @for (k of kinds; track k.id; let i = $index) {
            <button type="button" class="wall-kind kd-tone-{{ i + 1 }}" [attr.aria-pressed]="kind() === k.id" (click)="choose(k.id)">
              <svg [lucideIcon]="kindIcon(k.id)" class="kd-ic" [size]="26"></svg>
              <strong>{{ k.label }}</strong>
              <span>{{ k.hint }}</span>
            </button>
          }
        </div>

        @if (extras().length > 0) {
          <p class="wall-box__label">
            {{ extrasLabel() }}
            @if (kind() === 'question') {
              <small>(we guessed — tap to change)</small>
            }
          </p>
          <div class="wall-box__chips" role="group" [attr.aria-label]="extrasLabel()">
            @for (c of extras(); track c.code) {
              <button type="button" class="wall-chip" [attr.aria-pressed]="picked() === c.code" (click)="pick(c.code)">
                <svg [lucideIcon]="extraIcon(c.code)" class="kd-ic" [size]="16"></svg> {{ c.label }}
              </button>
            }
          </div>
        }

        @if (kind()==='question') {
          <p class="wall-box__label">How can people answer?</p>
          <kd-question-format [value]="answerFormat" />
        }
        @if (needsCountry()) {
          <p class="wall-box__label">Where are you writing from? <small>(strangers see only the country)</small></p>
          <kd-country-picker
            label="Your country"
            placeholder="Your country…"
            [required]="true"
            [remember]="true"
            [invalid]="originMissing()"
            [value]="origin()"
            (valueChange)="setOrigin($event)"
          />
        }

        @if (error()) {
          <p class="kd-hint" role="alert">{{ error() }}</p>
        }
        <div class="cs-send">
          <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="sending()" (click)="send()">
            <svg lucidePin class="kd-ic" [size]="19"></svg> {{ sending() ? 'Sending…' : sendLabel() }}
          </button>
        </div>
      </div>
    </kd-sheet>
  `,
})
export class ComposeSheetComponent {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly meta = inject(MetadataService);
  readonly room = inject(RoomService);

  readonly kinds = COMPOSE_KINDS;
  readonly text = signal('');
  readonly kind = signal<ComposeKind>('note');
  readonly manual = signal(false);
  readonly picked = signal<string | null>(null);
  readonly topicManual = signal(false);
  readonly sending = signal(false);
  /** Letters and questions carry the writer's country, so it is asked (once, then remembered). */
  readonly answerFormat = new QuestionFormat();
  readonly origin = signal('');
  readonly originMissing = signal(false);
  readonly error = signal<string | null>(null);
  private readonly promptIndex = signal(0);

  readonly needsCountry = computed(() => this.kind() === 'letter' || this.kind() === 'question');
  readonly guessed = computed(() => !this.manual() && this.text().trim().length > 0);
  readonly placeholder = computed(() => PROMPTS[this.promptIndex() % PROMPTS.length]);
  readonly maxLength = computed(() => {
    const kind = this.kind();
    switch (kind) {
      case 'note':
        return LIMITS.kindnessContent.max;
      case 'letter':
        return LIMITS.letterContent.max;
      case 'request':
        return LIMITS.kindnessNote.max;
      case 'question':
        return LIMITS.questionTitle.max + LIMITS.questionContext.max;
      default:
        return assertNever(kind);
    }
  });

  readonly extras = computed<CategoryOption[]>(() => {
    const meta = this.meta.metadata();
    const kind = this.kind();
    switch (kind) {
      case 'letter':
        return meta?.letterCategories ?? [];
      case 'request':
        return meta?.kindnessCategories ?? [];
      case 'question':
        return meta?.perspectiveCategories ?? [];
      case 'note':
        return [];
      default:
        return assertNever(kind);
    }
  });

  readonly extrasLabel = computed(() => {
    const kind = this.kind();
    switch (kind) {
      case 'letter':
        return 'Pick a stamp';
      case 'request':
        return 'What kind of kindness?';
      case 'question':
        return 'Topic';
      case 'note':
        return '';
      default:
        return assertNever(kind);
    }
  });

  readonly sendLabel = computed(() => {
    const kind = this.kind();
    switch (kind) {
      case 'note':
        return 'Send it to someone who needs it';
      case 'letter':
        return 'Pin it to the wall';
      case 'request':
        return 'Ask for kindness';
      case 'question':
        return 'Ask the world';
      default:
        return assertNever(kind);
    }
  });

  constructor() {
    effect(() => {
      if (!this.room.composeOpen()) return;
      void this.meta.load().catch(() => null);
      const seeded = this.room.composeKind();
      if (seeded) {
        this.kind.set(seeded);
        this.manual.set(true);
      }
    });

    const rotate = setInterval(() => {
      if (this.room.composeOpen() && !this.text()) this.promptIndex.update((i) => i + 1);
    }, 3200);
    inject(DestroyRef).onDestroy(() => clearInterval(rotate));
  }

  kindLabel(kind: ComposeKind): string {
    return COMPOSE_KINDS.find((k) => k.id === kind)?.label ?? '';
  }

  kindIcon(kind: ComposeKind): LucideIconInput {
    return KIND_ICONS[kind];
  }

  extraIcon(code: string): LucideIconInput {
    const kind = this.kind();
    switch (kind) {
      case 'letter':
        return iconFor(LETTER_ICONS, code);
      case 'request':
        return iconFor(KINDNESS_ICONS, code);
      case 'question':
      case 'note':
        return iconFor(TOPIC_ICONS, code);
      default:
        return assertNever(kind);
    }
  }

  onType(value: string): void {
    this.text.set(value);
    this.error.set(null);
    if (this.manual() || !value.trim()) return;
    const next = guessKind(value);
    if (next !== this.kind()) {
      this.kind.set(next);
      this.picked.set(null);
      this.topicManual.set(false);
    }
    if (next === 'question' && !this.topicManual()) this.picked.set(guessTopic(value));
  }

  choose(kind: ComposeKind): void {
    this.manual.set(true);
    this.error.set(null);
    if (kind === this.kind()) return;
    this.kind.set(kind);
    this.topicManual.set(false);
    this.picked.set(kind === 'question' ? guessTopic(this.text()) : null);
  }

  setOrigin(code: string): void {
    this.origin.set(code);
    this.originMissing.set(false);
    this.error.set(null);
  }

  pick(code: string): void {
    this.picked.set(code);
    this.error.set(null);
    if (this.kind() === 'question') this.topicManual.set(true);
  }

  async send(): Promise<void> {
    const kind = this.kind();
    const text = this.text().trim();
    const problem = validateCompose(kind, text, this.picked()) ?? (kind==='question'?this.answerFormat.validate():null);
    if (problem) {
      this.error.set(problem);
      return;
    }
    if (this.needsCountry() && !this.origin()) {
      this.originMissing.set(true);
      this.error.set('Choose your country first — strangers see where your words come from.');
      return;
    }
    this.sending.set(true);
    try {
      await this.submit(kind, text);
      this.push.offerAfterInteraction();
      this.reset();
      this.room.closeCompose();
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Could not send that. Please try again.'));
    } finally {
      this.sending.set(false);
    }
  }

  private async submit(kind: ComposeKind, text: string): Promise<void> {
    const origin = this.origin() || undefined;
    switch (kind) {
      case 'note': {
        const res = await this.api.giveKindness({ category: 'GENERAL_ENCOURAGEMENT', content: text });
        this.toast.show({
          tone: res.heldForReview ? 'warning' : 'success',
          title: res.heldForReview ? 'Held for a gentle check' : res.deliveredImmediately ? 'It just landed with someone' : 'Waiting for the next person who asks',
          message: 'They’ll never know who you are.',
        });
        return;
      }
      case 'letter': {
        const category = this.picked() ?? 'OTHER';
        const title = titleFromText(text);
        const created = await this.api.createLetter({
          title,
          content: text,
          category,
          visibility: 'PUBLIC',
          countryPreference: 'ANY',
          originCountry: origin,
          allowReplies: true,
        });
        if (created.heldForReview) {
          this.toast.show({ tone: 'warning', title: 'Letter held for a gentle check', message: 'It’ll be pinned once a moderator has read it.' });
          return;
        }
        this.room.pin(
          letterItem(
            {
              publicId: created.publicId,
              title,
              excerpt: text.slice(0, 160),
              contentLength: text.length,
              category,
              visibility: 'PUBLIC',
              originCountry: origin ?? null,
              countryPreference: 'ANY',
              allowReplies: true,
              replyCount: 0,
              isOwn: true,
              savedPublicId: null,
              createdAt: created.createdAt,
            },
            true,
          ),
        );
        this.toast.show({ tone: 'success', title: `Pinned to the wall from ${this.meta.countryName(origin)}`, message: 'Replies arrive privately in your mailbox.' });
        this.showOnWall();
        return;
      }
      case 'request': {
        const category = this.picked() ?? 'GENERAL_ENCOURAGEMENT';
        const res = await this.api.requestKindness({ category, promptNote: text || undefined });
        if (res.matched && res.message) {
          this.toast.show({
            tone: 'success',
            title: 'A stranger already wrote to you',
            message: 'It’s waiting in your mailbox.',
            actionLabel: 'Open mailbox',
            actionPath: '/inbox',
          });
          return;
        }
        this.room.pin(requestItem({ publicId: res.requestPublicId, category, promptNote: text || null, createdAt: new Date().toISOString() }, true));
        this.toast.show({ tone: 'success', title: 'Your request is out there', message: 'Warm words will land in your mailbox.' });
        this.showOnWall();
        return;
      }
      case 'question': {
        const { title, context } = splitQuestion(text);
        const category = this.picked() ?? guessTopic(text);
        const created = await this.api.createQuestion({ title, context, category, options:this.answerFormat.options, multiple:this.answerFormat.multiple, countryPreference: 'ANY', originCountry: origin });
        if (created.heldForReview) {
          this.toast.show({ tone: 'warning', title: 'Held for a gentle check', message: 'It’ll be visible once a moderator has read it.' });
          return;
        }
        this.room.pin(
          questionItem(
            {
              publicId: created.publicId,
              title: created.title,
              context: context ?? null,
              category: created.category,
              countryPreference: 'ANY',
              originCountry: origin ?? null,
              poll:created.poll,
              answerCount: 0,
              isOwn: true,
              savedPublicId: null,
              createdAt: created.createdAt,
            },
            true,
          ),
        );
        this.toast.show({ tone: 'success', title: `Your question is travelling from ${this.meta.countryName(origin)}`, message: 'Answers will arrive in your mailbox.' });
        this.showOnWall();
        return;
      }
      default:
        assertNever(kind);
    }
  }

  private showOnWall(): void {
    this.room.go('wall', undefined, { scroll: true, replace: this.room.tab() === 'wall' });
  }

  private reset(): void {
    this.answerFormat.reset();
    this.text.set('');
    this.kind.set('note');
    this.manual.set(false);
    this.picked.set(null);
    this.topicManual.set(false);
    this.error.set(null);
  }
}