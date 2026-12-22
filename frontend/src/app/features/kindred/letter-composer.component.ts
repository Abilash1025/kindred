import { Component, OnInit, computed, linkedSignal, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideDynamicIcon,
  LucideLightbulb,
  LucideMail,
  LucideMessageCircle,
  LucideSend,
  LucideStamp,
} from '@lucide/angular';
import { LIMITS, readTone } from '../../core/kindred/compose';
import { LETTER_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import { letterItem } from '../../core/kindred/wall';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { SessionService } from '../../core/services/session.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { CountryPickerComponent } from '../../shared/components/country-picker.component';

interface LetterDraft {
  title:string;
  content:string;
  category:string|null;
  visibility:'PUBLIC'|'PRIVATE';
  countryPreference:string;
  originCountry:string;
  allowReplies:boolean;
}

const SPARKS = [
  'Today I noticed something small that helped…',
  'Something I wish someone had told me sooner:',
  'To whoever feels behind right now,',
  'A tiny thing that made my week softer was',
];

@Component({
  selector: 'kd-letter-composer',
  standalone: true,
  imports: [FormsModule, CountryPickerComponent, LucideDynamicIcon, LucideLightbulb, LucideMail, LucideMessageCircle, LucideSend, LucideStamp],
  template: `
    <div class="kd-compose">
      <div>
        <div class="paper-tools">
          <button type="button" (click)="preview.set(!preview())" [attr.aria-pressed]="preview()">{{ preview() ? 'Edit letter' : 'Preview' }}</button>
          <button type="button" (click)="saveDraft()" [disabled]="!(content().trim() || title().trim())">Save draft</button>
          @if (draft()) {
            <button type="button" (click)="restoreDraft()">Restore draft</button>
            <button type="button" (click)="discardDraft()">Delete draft</button>
          }
        </div>
        <div class="kd-paper" [class.paper-preview]="preview()">
          <div class="kd-paper__stamp">
            @if (category(); as c) {
              <span class="kd-paper__stamped kd-tone-{{ stampTone(c) }}">
                <svg [lucideIcon]="letterIcon(c)" class="kd-ic" [size]="30"></svg>
                <small>{{ meta.letterCategoryLabel(c) }}</small>
              </span>
            } @else {
              <span><svg lucideStamp class="kd-ic" [size]="26"></svg><small>stamp</small></span>
            }
          </div>
          <p class="kd-paper__greet">Dear stranger,</p>
          @if(preview()){
            <h3>{{ title() || 'Untitled letter' }}</h3>
            <p class="paper-message">{{ content() || 'Your words will appear here.' }}</p>
          } @else {
          <input
            class="kd-paper__subject"
            type="text"
            aria-label="Letter title"
            placeholder="Give it a short title…"
            [maxlength]="limits.letterTitle.max"
            [ngModel]="title()"
            (ngModelChange)="title.set($event); error.set(null)"
          />
          <textarea
            class="kd-paper__write"
            rows="8"
            aria-label="Your letter"
            [maxlength]="limits.letterContent.max"
            [placeholder]="sparks[0]"
            [ngModel]="content()"
            (ngModelChange)="content.set($event); error.set(null)"
          ></textarea>
          }
          <p class="kd-paper__sign">— someone, somewhere</p>
        </div>
        <p class="draft-help">Drafts stay in this tab until you close it. Saving replaces the previous draft.</p>
        <div class="kd-sparks" [hidden]="preview()">
          <span class="kd-sparks__label"><svg lucideLightbulb class="kd-ic" [size]="16"></svg> Need a spark?</span>
          @for (s of sparks; track s) {
            <button type="button" class="kd-spark" (click)="useSpark(s)">{{ s }}</button>
          }
        </div>
      </div>

      <div>
        <p class="kd-step"><b>1</b> Pick a stamp</p>
        <div class="kd-stamps" role="group" aria-label="Letter stamp">
          @for (c of meta.metadata()?.letterCategories ?? []; track c.code; let i = $index) {
            <button
              type="button"
              class="kd-stamp kd-tone-{{ (i % 4) + 1 }}"
              [attr.aria-pressed]="category() === c.code"
              (click)="category.set(c.code); error.set(null)"
            >
              <svg [lucideIcon]="letterIcon(c.code)" class="kd-ic" [size]="26"></svg>{{ c.label }}
            </button>
          }
        </div>

        <p class="kd-step"><b>2</b> How should it travel?</p>
        <div class="kd-travel" role="group" aria-label="Visibility">
          <button type="button" class="kd-travel__opt" [attr.aria-pressed]="visibility() === 'PUBLIC'" (click)="visibility.set('PUBLIC')">
            <svg lucideMail class="kd-ic" [size]="26"></svg><strong>Open postcard</strong><span>Pinned to the wall for anyone to read.</span>
          </button>
          <button type="button" class="kd-travel__opt" [attr.aria-pressed]="visibility() === 'PRIVATE'" (click)="visibility.set('PRIVATE')">
            <svg lucideMail class="kd-ic" [size]="26"></svg><strong>Sealed envelope</strong><span>Lands in one stranger’s mailbox.</span>
          </button>
        </div>

        <div class="kd-fields">
          <div class="kd-field">
            <span class="kd-label">Writing from</span>
            <kd-country-picker
              label="Your country"
              placeholder="Your country…"
              [required]="true"
              [remember]="true"
              [invalid]="originMissing()"
              [value]="originCountry()"
              (valueChange)="setOrigin($event)"
            />
            <span class="kd-fine">Readers see the country, never anything more.</span>
          </div>
          @if (visibility() === 'PRIVATE') {
            <div class="kd-field">
              <span class="kd-label">Send it toward</span>
              <kd-country-picker label="Send it toward" placeholder="Anywhere in the world" [anywhere]="true" [value]="countryPreference()" (valueChange)="countryPreference.set($event)" />
            </div>
          }
        </div>

        <button type="button" class="kd-switch" role="switch" [attr.aria-checked]="allowReplies()" (click)="allowReplies.set(!allowReplies())">
          <span class="kd-switch__ui"></span>
          <span><svg lucideMessageCircle class="kd-ic" [size]="17"></svg> Let them write back</span>
        </button>

        <div class="kd-tone" [class.is-harsh]="!!tone().harsh">
          <span class="kd-tone__bar"><i [style.width.%]="tonePercent()"></i></span>
          <span class="kd-tone__label">{{ tone().label }}</span>
        </div>

        @if (error()) {
          <p class="kd-hint" role="alert">{{ error() }}</p>
        }
        <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="sending()" (click)="send()">
          <svg lucideSend class="kd-ic" [size]="19"></svg> {{ sending() ? 'Sending…' : visibility() === 'PUBLIC' ? 'Pin it to the wall' : 'Seal and send' }}
        </button>
        <p class="kd-fine">Checked gently for safety before anyone reads it.</p>
      </div>
    </div>
  `,
})
export class LetterComposerComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly session = inject(SessionService);
  readonly preview = signal(false);

  private readonly draftKey = computed(()=>{
    const id=this.session.session()?.sessionPublicId;
    return id ? 'kindout:letter-draft:'+id : null;
  });
  readonly draft = linkedSignal(()=>{
    const key=this.draftKey();
    if (!key) return null;
    try {
      const raw=sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) as LetterDraft : null;
    } catch {return null;}
  });

  saveDraft(): void {
    const key=this.draftKey();
    const value: LetterDraft = {
      title:this.title(), content:this.content(), category:this.category(),
      visibility:this.visibility(), countryPreference:this.countryPreference(),
      originCountry:this.originCountry(), allowReplies:this.allowReplies()
    };
    try {
      if(!key) throw new Error();
      sessionStorage.setItem(key,JSON.stringify(value));
      this.draft.set(value);
      this.toast.show({tone:'success',title:'Draft saved in this tab'});
    } catch {
      this.toast.show({tone:'warning',title:'Could not save a draft in this tab'});
    }
  }

  restoreDraft():void {
    const draft=this.draft();
    if(!draft) return;
    if((this.content() || this.title()) && !window.confirm('Replace the current letter with your saved draft?')) return;
    this.title.set(draft.title);
    this.content.set(draft.content);
    this.category.set(draft.category);
    this.visibility.set(draft.visibility);
    this.countryPreference.set(draft.countryPreference);
    this.setOrigin(draft.originCountry);
    this.allowReplies.set(draft.allowReplies);
    this.preview.set(false);
  }

  discardDraft():void {
    const key=this.draftKey();
    if(key) {
      try { sessionStorage.removeItem(key);this.draft.set(null); }
      catch { this.toast.show({tone:'warning',title:'Could not delete your draft'}); }
    }
  }
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  private readonly room = inject(RoomService);
  readonly meta = inject(MetadataService);

  readonly limits = LIMITS;
  readonly sparks = SPARKS;
  readonly title = signal('');
  readonly content = signal('');
  readonly category = signal<string | null>(null);
  readonly visibility = signal<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  readonly countryPreference = signal('ANY');
  readonly originCountry = signal('');
  readonly originMissing = signal(false);
  readonly allowReplies = signal(true);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);

  readonly tone = computed(() => readTone(`${this.title()} ${this.content()}`));
  readonly tonePercent = computed(() => Math.max(4, Math.round(this.tone().score * 100)));

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch(() => null);
  }

  letterIcon(code: string) {
    return iconFor(LETTER_ICONS, code);
  }

  stampTone(code: string): number {
    const index = (this.meta.metadata()?.letterCategories ?? []).findIndex((c) => c.code === code);
    return (Math.max(index, 0) % 4) + 1;
  }

  useSpark(spark: string): void {
    this.content.update((text) => (text.trim() ? `${text.trimEnd()}\n${spark} ` : `${spark} `));
  }

  async send(): Promise<void> {
    const title = this.title().trim();
    const content = this.content().trim();
    const problem = this.validate(title, content);
    if (problem) {
      this.error.set(problem);
      return;
    }
    const category = this.category() ?? 'OTHER';
    this.sending.set(true);
    try {
      const created = await this.api.createLetter({
        title,
        content,
        category,
        visibility: this.visibility(),
        countryPreference: this.visibility() === 'PRIVATE' ? this.countryPreference() : 'ANY',
        originCountry: this.originCountry() || undefined,
        allowReplies: this.allowReplies(),
      });
      this.push.offerAfterInteraction();
      const draft=this.draft();
      if(draft && draft.title.trim()===title && draft.content.trim()===content) this.discardDraft();
      this.preview.set(false);
      this.reset();

      if (created.heldForReview) {
        this.toast.show({
          tone: 'warning',
          title: 'Letter held for a gentle check',
          message: 'A moderator will read it before it travels. You’ll find it in your mailbox.',
        });
        return;
      }
      if (this.visibility() === 'PUBLIC') {
        this.room.pin(
          letterItem(
            {
              publicId: created.publicId,
              title,
              excerpt: content.slice(0, 160),
              contentLength: content.length,
              category,
              visibility: 'PUBLIC',
              originCountry: this.originCountry() || null,
              countryPreference: 'ANY',
              allowReplies: this.allowReplies(),
              replyCount: 0,
              isOwn: true,
              savedPublicId: null,
              createdAt: created.createdAt,
            },
            true,
          ),
        );
      }
      this.toast.show({
        tone: 'success',
        title:
          this.visibility() === 'PUBLIC'
            ? 'Your open letter is on the wall'
            : created.deliveredImmediately
              ? 'Delivered to a waiting stranger'
              : 'Sealed and placed in the delivery queue',
        message: 'Any replies arrive privately in your mailbox.',
      });
      await this.router.navigate(['/letters', created.publicId]);
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Could not send your letter.'));
    } finally {
      this.sending.set(false);
    }
  }

  setOrigin(code: string): void {
    this.originCountry.set(code);
    this.originMissing.set(false);
    this.error.set(null);
  }

  private validate(title: string, content: string): string | null {
    if (this.tone().harsh) return this.tone().label;
    if (title.length < LIMITS.letterTitle.min) return 'Give your letter a short title (3+ characters).';
    if (content.length < LIMITS.letterContent.min) return 'A letter needs a few sentences — at least 20 characters.';
    if (!this.category()) return 'Pick a stamp so it finds the right reader.';
    if (!this.originCountry()) {
      this.originMissing.set(true);
      return 'Choose your country first — readers see where a letter comes from.';
    }
    return null;
  }

  private reset(): void {
    this.title.set('');
    this.content.set('');
    this.category.set(null);
    this.error.set(null);
  }
}
