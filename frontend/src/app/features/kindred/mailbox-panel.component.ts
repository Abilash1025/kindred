import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight,
  LucideBookmark,
  LucideGlobe,
  LucideHeartHandshake,
  LucideKeyRound,
  LucidePenLine,
  LucideShieldCheck,
} from '@lucide/angular';
import type { SavedMomentsResponse } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { SessionService } from '../../core/services/session.service';
import { InboxComponent } from '../inbox/inbox.component';

interface SavedPreview {
  key: string;
  kind: string;
  title: string;
  link: string[];
}

@Component({
  selector: 'kd-mailbox-panel',
  standalone: true,
  imports: [
    RouterLink,
    InboxComponent,
    LucideArrowRight,
    LucideBookmark,
    LucideGlobe,
    LucideHeartHandshake,
    LucideKeyRound,
    LucidePenLine,
    LucideShieldCheck,
  ],
  template: `
    <div class="room-mail">
      <app-inbox [embedded]="true" />
      <aside class="room-mail__side">
        <nav class="mbx-go" aria-label="Start something">
          <a routerLink="/letters/write"><svg lucidePenLine class="kd-ic" [size]="18"></svg> Write a letter</a>
          <a routerLink="/kindness"><svg lucideHeartHandshake class="kd-ic" [size]="18"></svg> Ask for kindness</a>
          <a routerLink="/perspectives"><svg lucideGlobe class="kd-ic" [size]="18"></svg> Ask the world</a>
        </nav>
        <div class="room-key">
          <span class="room-key__icon"><svg lucideKeyRound class="kd-ic" [size]="24"></svg></span>
          <div>
            @if (hasKey()) {
              <p class="room-key__title">Your recovery key is set.</p>
              <p class="room-key__text">
                It ends in <b>{{ keyHint() }}</b>. Use it to open this mailbox on another device — or make a new one.
              </p>
            } @else {
              <p class="room-key__title">It all lives on this device.</p>
              <p class="room-key__text">No inbox to log into. Keep a recovery key to open it somewhere else.</p>
            }
            <a class="kd-link" routerLink="/session-recovery">
              <svg lucideArrowRight [size]="15"></svg> {{ hasKey() ? 'Manage my recovery key' : 'Get my recovery key' }}
            </a>
          </div>
        </div>

        <p class="kd-eyebrow room-mail__saved-label"><svg lucideBookmark class="kd-ic" [size]="17"></svg> Kept on your line</p>
        @if (saved().length === 0) {
          <p class="kd-fine">Nothing kept yet. Tap the bookmark on any letter or question to keep it here.</p>
        } @else {
          <ul class="saved-line">
            @for (item of saved(); track item.key; let i = $index) {
              <li class="saved-line__item kd-tone-{{ (i % 4) + 1 }}">
                <a [routerLink]="item.link">
                  <small>{{ item.kind }}</small>
                  <span>{{ item.title }}</span>
                </a>
              </li>
            }
          </ul>
          <a class="kd-link" routerLink="/saved"><svg lucideArrowRight [size]="15"></svg> See everything you kept</a>
        }

        <div class="room-safety">
          <svg lucideShieldCheck class="kd-ic" [size]="20"></svg>
          <p>Something felt wrong? <a routerLink="/safety">Safety centre</a> · blocks live under <a routerLink="/session-recovery">your key</a>.</p>
        </div>
      </aside>
    </div>
  `,
})
export class MailboxPanelComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly session = inject(SessionService);

  readonly hasKey = computed(() => this.session.session()?.hasRecoveryCode ?? false);
  readonly keyHint = computed(() => this.session.session()?.recoveryHint ?? '····');
  readonly saved = signal<SavedPreview[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      this.saved.set(toPreview(await this.api.getSavedMoments()).slice(0, 4));
    } catch {
      this.saved.set([]);
    }
  }
}

function toPreview(res: SavedMomentsResponse): SavedPreview[] {
  return [
    ...res.letters.map((l) => ({ key: l.savedPublicId, kind: 'Letter', title: l.title, link: ['/letters', l.publicId], at: l.savedAt })),
    ...res.questions.map((q) => ({ key: q.savedPublicId, kind: 'Question', title: q.title, link: ['/perspectives', q.publicId], at: q.savedAt })),
    ...res.kindness.map((k) => ({ key: k.savedPublicId, kind: 'Kind note', title: k.content.slice(0, 80), link: ['/saved'], at: k.savedAt })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ at: _at, ...rest }) => rest);
}
