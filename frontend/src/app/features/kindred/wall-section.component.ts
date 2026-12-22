import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';
import { letterToCard } from '../../core/kindred/wall-cards';
import { Router } from '@angular/router';
import {
  LucideArrowRight,
  LucideBookmark,
  LucideClock,
  LucideEarth,
  LucideHandHeart,
  LucideMail,
  LucideMessageCircle,
  LucidePlus,
  LucideRefreshCw,
} from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import { KINDNESS_HINTS } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import {
  type WallItem,
  type WallKind,
  countWall,
  filterWall,
  interleaveWall,
} from '../../core/kindred/wall';
import type { OpenKindnessRequestItem } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { ToastService } from '../../core/services/toast.service';

import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SheetComponent } from '../../shared/components/sheet.component';
import { ReactionsComponent } from './reactions.component';
import { PollComponent } from '../../shared/components/poll.component';
import type { PollResult } from '../../core/models/kindred.models';
import { nextCursor, wallCountries } from '../../core/kindred/wall';

const MAX_VISIBLE = 12;
const FETCH_LETTERS = 18;
const FETCH_QUESTIONS = 12;
const LIVE_INTERVAL_MS = 8500;
const FRESH_MS = 3500;

/**
 * "Right now on the wall": a live masonry feed of real letters, kindness requests,
 * and questions from strangers, themed in Kindout's navy & burgundy palette.
 */
@Component({
  selector: 'kd-wall-section',
  standalone: true,
  imports: [

    RelativeTimePipe,
    NgTemplateOutlet, FormsModule, SheetComponent, ReactionsComponent, PollComponent,
    LucideArrowRight,
    LucideBookmark,
    LucideClock,
    LucideEarth,
    LucideHandHeart,
    LucideMail,
    LucideMessageCircle,
    LucidePlus,
    LucideRefreshCw,
  ],
  template: `
    <section
      class="kd-section wl"
      id="wall"
      (mouseenter)="hovered = true"
      (mouseleave)="hovered = false"
    >
      <div class="kd-wrap"><ng-container *ngTemplateOutlet="feed; context: {full:false}" /></div>
      <kd-sheet [xl]="true" [open]="windowOpen() && !detailOpen() && !room.requestOpen() && !room.composeOpen()" label="The full wall" (closed)="windowOpen.set(false)">
        @if(windowOpen()){
          <div class="all-wall"><ng-container *ngTemplateOutlet="feed; context: {full:true}" /></div>
        }
      </kd-sheet>
      <ng-template #feed let-full="full">
        <div class="wl-head">
          <div class="wl-head__copy">
            <h2 class="wl-title">@if(full){The full <em>wall</em>} @else {Right now <em>on the wall</em>}</h2>
            <p class="wl-sub">
              Read a letter, offer kindness or share your perspective.
            </p>
          </div>

          <div class="wl-filters" role="group" aria-label="Filter the wall">
            @for (tab of filterTabs; track tab.id) {
              <button
                type="button"
                class="wl-f"
                [class.is-on]="kind() === tab.id"
                [attr.aria-pressed]="kind() === tab.id"
                (click)="setKind(tab.id)"
              >
                @switch (tab.id) {
                  @case ('letter') {
                    <svg lucideMail class="kd-ic" [size]="14"></svg>
                  }
                  @case ('request') {
                    <svg lucideHandHeart class="kd-ic" [size]="14"></svg>
                  }
                  @case ('question') {
                    <svg lucideEarth class="kd-ic" [size]="14"></svg>
                  }
                }
                <span>{{ tab.label }}</span>
                <span class="wl-n">{{ counts()[tab.id] }}</span>
              </button>
            }
          </div>
        </div>

        <div class="wl-tools">
          <input type="search" placeholder="Search the wall" aria-label="Search the wall" [ngModel]="query()" (ngModelChange)="query.set($event); limit.set(12)" />
          <select aria-label="Country" [ngModel]="country()" (ngModelChange)="country.set($event); limit.set(12)">
            <option value="">All countries</option>
            @for (code of countries(); track code) { <option [value]="code">{{ meta.countryName(code) }}</option> }
          </select>
          <select aria-label="Sort wall" [ngModel]="sort()" (ngModelChange)="sort.set($event); limit.set(12)">
            <option value="mix">Mixed</option><option value="new">Newest</option><option value="demo">Demo posts</option><option value="saved">Saved only</option>
          </select>
          <button class="wl-add" (click)="compose()"><svg lucidePlus [size]="16"></svg> Add to wall</button>
        </div>
        @if (!full && stream().length && !query()) {
          <div class="wl-flow" [class.still]="paused()" aria-label="Featured posts">
            <div class="wl-track">
              @for (copy of [0,1]; track copy) {
                <div [attr.aria-hidden]="copy ? 'true' : null">
                  @for (item of stream(); track item.key) {
                    <button type="button" [attr.tabindex]="copy ? -1 : 0" (click)="read(item)">{{ title(item) }}</button>
                  }
                </div>
              }
            </div>
          </div>
        }
        @if (full && fetching()) { <p class="wl-notice" role="status">Loading more posts…</p> }
        @if (error() && items().length) { <p class="wl-notice">{{ error() }} <button (click)="reload()">Retry</button></p> }
        @if (loading()) {
          <div class="wl-feed" aria-busy="true" aria-label="Loading the wall">
            @for (s of skeletons; track s) {
              <div class="wl-post wl-post--skeleton" aria-hidden="true">
                <span class="wl-sk wl-sk--sm"></span>
                <span class="wl-sk wl-sk--lg"></span>
                <span class="wl-sk wl-sk--md"></span>
                <span class="wl-sk wl-sk--md"></span>
              </div>
            }
          </div>
        } @else if (error() && items().length === 0) {
          <div class="wl-empty">
            <p class="wl-empty__title">The wall didn’t load right now.</p>
            <p class="wl-empty__sub">{{ error() }}</p>
            <button type="button" class="kd-btn kd-btn--ghost" (click)="reload()">
              <svg lucideRefreshCw class="kd-ic" [size]="17"></svg>
              Try again
            </button>
          </div>
        } @else if (visible().length === 0) {
          <div class="wl-empty">
            <p class="wl-empty__title">Nothing here yet.</p>
            <p class="wl-empty__sub">
              @if (kind() !== 'all') {
                No posts match this filter yet — try viewing everything or add your own.
              } @else {
                Leave a letter, kindness note, or question and it will appear right here.
              }
            </p>
            <div class="wl-empty__acts">
              @if (kind() !== 'all') {
                <button type="button" class="kd-btn kd-btn--ghost" (click)="setKind('all')">
                  Show all
                </button>
              }
              <button type="button" class="kd-btn kd-btn--primary" (click)="compose()">
                <svg lucidePlus class="kd-ic" [size]="17"></svg>
                Add to the wall
              </button>
            </div>
          </div>
        } @else {
          <div class="wl-feed">
            @for (item of (full ? filtered() : visible()); track item.key) {
              @switch (item.type) {
                @case ('letter') {
                  <article
                    class="wl-post"
                    [class.is-fresh]="isFresh(item.key)"
                    [attr.data-kind]="'letter'"
                  >
                    <button
                      type="button"
                      class="wl-hit"
                      [attr.aria-label]="'Open letter: ' + item.data.title"
                      (click)="openLetter(item.data.publicId)"
                    ></button>
                    <div class="wl-top">
                      <span class="wl-tag wl-tag--letter">
                        <svg lucideMail class="kd-ic" [size]="13"></svg>
                        Letter · {{ meta.letterCategoryLabel(item.data.category) }}
                      </span>
                      <span class="wl-time" [class.demo]="isDemo(item)" [attr.title]="item.data.createdAt | relativeTime">{{ isDemo(item) ? 'Demo' : (item.data.createdAt | relativeTime) }}</span>
                    </div>
                    <h4 class="wl-card-title">{{ item.data.title }}</h4>
                    <p class="wl-card-body">{{ item.data.excerpt }}…</p>
                    <div class="wl-bot">
                      <span class="wl-who">
                        <i class="wl-who__ic wl-who__ic--letter" aria-hidden="true">
                          <svg lucideMail class="kd-ic" [size]="12"></svg>
                        </i>
                        <span>{{ meta.countryName(item.data.originCountry) }}</span>
                      </span>
                      <div class="wl-react">
                        @if (canReact(item)) {
                          <kd-reactions [item]="item" (changed)="reaction(item, $event)" />
                        }
                        <button
                          type="button"
                          class="wl-rb wl-rb--icon"
                          [class.is-on]="!!item.data.savedPublicId"
                          [attr.aria-pressed]="!!item.data.savedPublicId"
                          [attr.aria-label]="item.data.savedPublicId ? 'Remove from saved' : 'Save this letter'"
                          (click)="toggleSave(item, $event)"
                        >
                          <svg lucideBookmark class="kd-ic" [size]="14"></svg>
                        </button>
                        <button
                          type="button"
                          class="wl-rb"
                          (click)="openLetter(item.data.publicId, $event)"
                        >
                          <svg lucideMessageCircle class="kd-ic" [size]="14"></svg>
                          <span>Reply</span>
                        </button>
                      </div>
                    </div>
                    @if (item.pending) {
                      <span class="wl-pending">
                        <svg lucideClock class="kd-ic" [size]="12"></svg>
                        Just pinned by you
                      </span>
                    }
                  </article>
                }
                @case ('request') {
                  <article
                    class="wl-post"
                    [class.is-fresh]="isFresh(item.key)"
                    [attr.data-kind]="'request'"
                  >
                    <div class="wl-top">
                      <span class="wl-tag wl-tag--kind">
                        <svg lucideHandHeart class="kd-ic" [size]="13"></svg>
                        Kindness
                      </span>
                      <span class="wl-time" [class.demo]="isDemo(item)" [attr.title]="item.data.createdAt | relativeTime">{{ isDemo(item) ? 'Demo' : (item.data.createdAt | relativeTime) }}</span>
                    </div>
                    <h4 class="wl-card-title wl-card-title--soft">
                      {{ meta.kindnessCategoryLabel(item.data.category) }}
                    </h4>
                    <p class="wl-card-body">
                      “{{ item.data.promptNote || hint(item.data.category) }}”
                    </p>
                    <div class="wl-bot">
                      <span class="wl-who">
                        <i class="wl-who__ic wl-who__ic--kind" aria-hidden="true">
                          <svg lucideHandHeart class="kd-ic" [size]="12"></svg>
                        </i>
                        <span>Anonymous stranger</span>
                      </span>
                      <div class="wl-react">
                        @if (canReact(item)) {
                          <kd-reactions [item]="item" (changed)="reaction(item, $event)" />
                        }
                        @if (item.pending) {
                          <span class="wl-pending-inline">
                            <svg lucideClock class="kd-ic" [size]="12"></svg>
                            Your request
                          </span>
                        } @else {
                          <button
                            type="button"
                            class="wl-rb wl-rb--warm"
                            (click)="openRequest(item.data)"
                          >
                            <svg lucideHandHeart class="kd-ic" [size]="14"></svg>
                            <span>Send warmth</span>
                          </button>
                        }
                      </div>
                    </div>
                  </article>
                }
                @case ('question') {
                  <article
                    class="wl-post"
                    [class.is-fresh]="isFresh(item.key)"
                    [attr.data-kind]="'question'"
                  >
                    <button
                      type="button"
                      class="wl-hit"
                      [attr.aria-label]="'Open question: ' + item.data.title"
                      (click)="openQuestion(item.data.publicId)"
                    ></button>
                    <div class="wl-top">
                      <span class="wl-tag wl-tag--ask">
                        <svg lucideEarth class="kd-ic" [size]="13"></svg>
                        {{ item.data.poll ? 'Poll' : 'Question' }} · {{ meta.perspectiveCategoryLabel(item.data.category) }}
                      </span>
                      <span class="wl-time" [class.demo]="isDemo(item)" [attr.title]="item.data.createdAt | relativeTime">{{ isDemo(item) ? 'Demo' : (item.data.createdAt | relativeTime) }}</span>
                    </div>
                    <h4 class="wl-card-title">{{ item.data.title }}</h4>
                    @if (item.data.poll; as ballot) {
                      <kd-poll [publicId]="item.data.publicId" [poll]="ballot" (updated)="updatePoll(item,$event)" />
                    }
                    <p class="wl-card-body wl-card-body--muted">
                      Asked from {{ meta.countryName(item.data.originCountry) }}
                    </p>
                    <div class="wl-bot">
                      <span class="wl-who">
                        <i class="wl-who__ic wl-who__ic--ask" aria-hidden="true">
                          <svg lucideEarth class="kd-ic" [size]="12"></svg>
                        </i>
                        <span>
                          {{ item.data.answerCount }}
                          {{ item.data.answerCount === 1 ? 'perspective' : 'perspectives' }}
                        </span>
                      </span>
                      <div class="wl-react">
                        @if (canReact(item)) {
                          <kd-reactions [item]="item" (changed)="reaction(item, $event)" />
                        }
                        <button type="button" class="wl-rb wl-rb--icon"
                          [class.is-on]="!!item.data.savedPublicId"
                          [attr.aria-pressed]="!!item.data.savedPublicId"
                          [attr.aria-label]="item.data.savedPublicId ? 'Remove from saved' : 'Save this question'"
                          (click)="toggleSave(item, $event)">
                          <svg lucideBookmark class="kd-ic" [size]="16"></svg>
                        </button>
                        <button
                          type="button"
                          class="wl-rb"
                          (click)="openQuestion(item.data.publicId, $event)"
                        >
                          <svg lucideMessageCircle class="kd-ic" [size]="14"></svg>
                          <span>Answer</span>
                        </button>
                      </div>
                    </div>
                    @if (item.pending) {
                      <span class="wl-pending">
                        <svg lucideClock class="kd-ic" [size]="12"></svg>
                        Just asked by you
                      </span>
                    }
                  </article>
                }
              }
            }
          </div>
        }

        @if (!full) {
        <div class="wl-more">
          @if (filtered().length>limit()) { <button (click)="viewMore()">View more</button> }

          <button
            type="button"
            class="wl-open-all"
            aria-haspopup="dialog"
            (click)="openWholeWall()"
          >
            <span>Open the wall</span>
            <svg lucideArrowRight class="kd-ic" [size]="17"></svg>
          </button>
        </div>
        }
      </ng-template>
    </section>
  `,
  styles: [
    `
      .wl {
        padding: clamp(64px, 7vw, 96px) 0 32px;
        background: #fff;
        position: relative;
      }

      .wl-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 24px;
        flex-wrap: wrap;
        margin-bottom: 34px;
      }

      .wl-title {
        margin: 12px 0 0;
        font-family: var(--font-display);
        font-weight: 560;
        font-size: clamp(32px, 4.2vw, 50px);
        letter-spacing: -0.03em;
        line-height: 1.06;
        color: var(--navy);
      }

      .wl-title em {
        font-style: italic;
        color: var(--burgundy);
      }

      .wl-sub {
        margin: 10px 0 0;
        color: var(--ink-soft);
        font-size: 16.5px;
        max-width: 54ch;
      }

      /* ── filters ── */
      .wl-filters {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        background: #fff;
        padding: 6px;
        border-radius: 999px;
        border: 1px solid var(--line);
        box-shadow: 0 2px 12px -6px rgba(31, 42, 68, 0.12);
      }

      .wl-f {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 9px 15px;
        border-radius: 999px;
        font-size: 14px;
        font-weight: 600;
        color: var(--ink-soft);
        transition: background 0.22s ease, color 0.22s ease, transform 0.22s ease;
      }

      .wl-f:hover {
        color: var(--navy);
      }

      .wl-f.is-on {
        background: var(--navy);
        color: #fff;
      }

      .wl-n {
        font-size: 12px;
        font-variant-numeric: tabular-nums;
        background: #fff;
        padding: 2px 8px;
        border-radius: 999px;
        color: var(--ink-soft);
      }

      .wl-f.is-on .wl-n {
        background: rgba(255, 255, 255, 0.2);
        color: #fff;
      }

      /* ── masonry feed ── */
      .wl-feed {
        columns: 4 266px;
        column-gap: 16px;
      }

      .wl-post {
        position: relative;
        break-inside: avoid;
        margin-bottom: 16px;
        background: #fff;
        border: 1px solid var(--line);
        border-radius: 20px;
        padding: clamp(14px, 1.25vw, 18px);
        box-shadow: 0 4px 14px -9px #1f2a4429;
        transition:
          transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
          box-shadow 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
          border-color 0.35s ease;
        animation: wl-enter 0.65s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .wl-post:hover {
        transform: translateY(-6px);
        box-shadow: 0 28px 50px -28px rgba(31, 42, 68, 0.34);
      }

      .wl-post.is-fresh {
        border-color: color-mix(in srgb, var(--burgundy) 55%, transparent);
        box-shadow:
          0 0 0 2px color-mix(in srgb, var(--burgundy) 40%, transparent),
          0 22px 42px -24px color-mix(in srgb, var(--burgundy) 55%, transparent);
      }

      .wl-hit {
        position: absolute;
        inset: 0;
        border-radius: 20px;
        z-index: 1;
        cursor: pointer;
      }

      .wl-hit:focus-visible {
        outline: 3px solid var(--sky);
        outline-offset: 2px;
      }

      .wl-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
      }

      .wl-tag {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 650;
        padding: 5px 11px;
        border-radius: 999px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 72%;
      }

      .wl-tag--letter {
        background: var(--tone-1);
        color: var(--burgundy);
      }

      .wl-tag--kind {
        background: var(--surface-2);
        color: var(--burgundy);
      }

      .wl-tag--ask {
        background: var(--tone-2);
        color: var(--navy);
      }

      .wl-time {
        font-size: 12.5px;
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      .wl-card-title {
        margin: 0 0 8px;
        font-family: var(--font-display);
        font-size: 18px;
        font-weight: 560;
        line-height: 1.32;
        letter-spacing: -0.015em;
        color: var(--navy);
      }

      .wl-card-title--soft {
        font-size: 17px;
        color: var(--burgundy);
      }

      .wl-card-body {
        margin: 0;
        font-size: 15px;
        line-height: 1.6;
        color: #444e6b;
      }

      .wl-card-body--muted {
        font-size: 14px;
        color: var(--ink-soft);
      }

      .wl-bot {
        position: relative;
        z-index: 2;
        margin-top: 14px;
        display: grid;
        grid-template-columns: minmax(0,1fr);
        gap: 12px;
      }

      .wl-who {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        font-weight: 500;
        color: var(--ink-soft);
        min-width: 0;
      }

      .wl-who > span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .wl-who__ic {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        flex: none;
        font-style: normal;
      }

      .wl-who__ic--letter {
        background: var(--tone-1);
        color: var(--burgundy);
      }

      .wl-who__ic--kind {
        background: var(--surface-2);
        color: var(--burgundy);
      }

      .wl-who__ic--ask {
        background: var(--tone-2);
        color: var(--navy);
      }

      .wl-react {
        display: flex;
        align-items: center;
        gap: 5px;
        padding-top: 11px;
        border-top: 1px solid var(--line);
      }

      .wl-rb {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 10px;
        min-height: 38px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: var(--surface);
        font-size: 13px;
        font-weight: 600;
        color: var(--ink-soft);
        transition:
          border-color 0.2s ease,
          color 0.2s ease,
          background 0.2s ease,
          transform 0.2s ease;
      }

      .wl-rb:hover {
        border-color: var(--navy);
        color: var(--navy);
        transform: translateY(-2px);
      }

      .wl-rb--icon {
        padding: 0 9px;
      }

      .wl-rb.is-on {
        background: var(--tone-1);
        border-color: color-mix(in srgb, var(--burgundy) 45%, transparent);
        color: var(--burgundy);
      }

      .wl-rb--warm:hover {
        background: var(--tone-1);
        border-color: color-mix(in srgb, var(--burgundy) 55%, transparent);
        color: var(--burgundy);
      }

      .wl-pending {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin-top: 12px;
        font-size: 12px;
        font-weight: 650;
        color: var(--burgundy);
      }

      .wl-pending-inline {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--ink-soft);
      }

      /* ── footer controls ── */
      .wl-more {
        margin-top: 16px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 14px;
      }

      .wl-open-all {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        min-height: 46px;
        padding: 0 24px;
        border-radius: 999px;
        background: var(--navy);
        color: #fff;
        font-size: 15px;
        font-weight: 650;
        box-shadow: 0 4px 0 var(--burgundy), 0 18px 32px -16px rgba(31, 42, 68, 0.55);
        transition: transform 0.3s var(--ease), box-shadow 0.3s var(--ease);
      }

      .wl-open-all:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 0 var(--burgundy), 0 22px 36px -16px rgba(31, 42, 68, 0.62);
      }

      .wl-open-all:active {
        transform: translateY(2px);
        box-shadow: 0 2px 0 var(--burgundy);
      }

      /* ── skeletons & empty ── */
      .wl-filters{border-radius:22px}
      .wl-tools,.wl-more{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
      .wl-tools{margin:0 0 23px}
      .wl-tools input,.wl-tools select,.wl-tools button,.wl-more button{font:500 14px var(--font-body);padding:12px 16px;border:1px solid var(--line);border-radius:14px;background:white;color:var(--navy);max-width:100%}
      .wl-tools input{flex:1 1 200px;min-width:0}
      .wl-tools select{flex:1 1 135px;max-width:195px;min-width:0}
      .wl-tools .wl-add,.wl-more .wl-open-all{background:var(--burgundy);color:white;border-color:var(--burgundy)}
      .wl-tools button:hover,.wl-more button:hover{box-shadow:0 3px 14px #74213e22}
      .wl-react{flex-wrap:wrap}
      .wl-react kd-reactions{margin-right:auto}
      .wl-rb:last-child{background:var(--tone-1);color:var(--burgundy)}
      .wl-rb:last-child:hover{background:var(--burgundy);color:white}
      .wl-card-title,.wl-card-body{overflow-wrap:anywhere}
      .wl-who{max-width:100%}
      .wl-notice{font-size:14px;padding:8px 0;color:var(--ink-soft)}
      .wl-post--skeleton {
        display: grid;
        gap: 12px;
        pointer-events: none;
        animation: none;
      }

      .wl-sk {
        display: block;
        height: 14px;
        border-radius: 999px;
        background: linear-gradient(90deg, var(--surface) 25%, var(--surface-2) 50%, var(--surface) 75%);
        background-size: 200% 100%;
        animation: wl-shimmer 1.4s ease-in-out infinite;
      }

      .wl-sk--sm {
        width: 34%;
        height: 22px;
      }

      .wl-sk--lg {
        width: 82%;
        height: 20px;
      }

      .wl-sk--md {
        width: 96%;
      }

      .wl-empty {
        padding: 48px 24px;
        text-align: center;
        background: #fff;
        border: 1px dashed var(--line);
        border-radius: 22px;
      }

      .wl-empty__title {
        margin: 0;
        font-family: var(--font-display);
        font-size: 24px;
        font-weight: 560;
        color: var(--navy);
      }

      .wl-empty__sub {
        margin: 8px auto 20px;
        max-width: 44ch;
        color: var(--ink-soft);
      }

      .wl-empty__acts {
        display: inline-flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
      }

      @keyframes wl-enter {
        from {
          opacity: 0;
          transform: translateY(-24px) scale(0.96);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }

      @keyframes wl-ripple {
        from {
          transform: scale(0.6);
          opacity: 0.9;
        }
        to {
          transform: scale(1.65);
          opacity: 0;
        }
      }

      @keyframes wl-shimmer {
        from {
          background-position: 200% 0;
        }
        to {
          background-position: -200% 0;
        }
      }

      @media (max-width: 780px) {
        .wl {
          padding: 24px 0 20px;
        }
      }

      @media (max-width: 570px) {
        .wl-filters {
          width: 100%;
          border-radius: 18px;
          justify-content: center;
        }

        .wl-f {
          padding: 8px 12px;
          font-size: 13px;
        }

        .wl-feed {
          columns: 1;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .wl-post,
        .wl-sk {
          animation: none;
        }
      }
    `,
  ],
})
export class WallSectionComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly meta = inject(MetadataService);
  readonly room = inject(RoomService);

  readonly words = input.required<readonly string[]>();
  readonly windowOpen = signal(false);
  readonly paused = input(false);
  readonly detailOpen = input(false);
  private readonly envelopes = inject(EnvelopeSurpriseService);

  surprise(): void {
    const letters = this.items().filter(item => item.type === 'letter').map(item => letterToCard(this.meta, item.data));
    this.envelopes.open(letters);
  }

  readonly filterTabs: readonly { id: WallKind | 'poll'; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'letter', label: 'Letters' },
    { id: 'request', label: 'Kindness' },
    { id: 'question', label: 'Questions' },
    { id: 'poll', label: 'Polls' },
  ];
  readonly skeletons = [0, 1, 2, 3, 4, 5];

  readonly items = signal<WallItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly kind = signal<WallKind | 'poll'>('all');
  readonly freshKeys = signal<ReadonlySet<string>>(new Set());

  readonly limit = signal(MAX_VISIBLE);
  readonly query = signal('');
  readonly country = signal('');
  readonly sort = signal('mix');
  readonly fetching = signal(false);
  readonly countries = computed(() => wallCountries(this.items()).sort((a,b)=>this.meta.countryName(a).localeCompare(this.meta.countryName(b))));
  readonly matches = computed(() => {
    const q = this.query().trim().toLowerCase();
    const result = filterWall(this.items(), 'all', this.country()).filter(item => {
      if (this.sort()==='demo' && !this.isDemo(item)) return false;
      if (this.sort()==='saved' && (item.type==='request'||!item.data.savedPublicId)) return false;
      const text = item.type==='letter' ? item.data.excerpt : item.type==='question' ? item.data.context : item.data.promptNote;
      return !q || [this.title(item),text,item.data.category].join(' ').toLowerCase().includes(q);
    });
    if (this.sort()==='new') result.sort((a,b)=>Date.parse(b.data.createdAt)-Date.parse(a.data.createdAt));
    return result;
  });
  readonly counts = computed(() => ({...countWall(this.matches()),poll:this.matches().filter(i=>i.type==='question'&&i.data.poll).length}));
  readonly filtered = computed(() => {
    const kind = this.kind();
    return kind==='poll' ? this.matches().filter(i=>i.type==='question'&&i.data.poll) : filterWall(this.matches(),kind,'');
  });
  readonly visible = computed(() => this.filtered().slice(0, this.limit()));
  readonly stream = computed(() => this.filtered().slice(0,8));

  isDemo(item: WallItem): boolean {
    return item.data.publicId.startsWith('dec0de00-a114-4e01-8000-');
  }

  title(item:WallItem):string {
    return item.type==='request' ? item.data.promptNote || this.meta.kindnessCategoryLabel(item.data.category) : item.data.title;
  }

  read(item:WallItem):void {
    if (item.type==='request') this.openRequest(item.data);
    else if (item.type==='letter') this.openLetter(item.data.publicId);
    else this.openQuestion(item.data.publicId);
  }

  compose():void {
    this.room.openCompose();
  }

  canReact(item:WallItem):boolean {
    return !item.pending && (item.type==='request' || !item.data.isOwn);
  }

  reaction(item:WallItem, mine:string|null):void {
    const emotions = new Set(item.data.reaction?.emotions ?? []);
    if(item.data.reaction?.mine) emotions.delete(item.data.reaction.mine);
    if(mine) emotions.add(mine);
    this.items.update(list=>list.map(i=>i.key===item.key?{...i,data:{...i.data,reaction:{mine,emotions:[...emotions]}}} as WallItem:i));
  }

  updatePoll(item:WallItem,poll:PollResult):void {
    this.items.update(list=>list.map(i=>i.key===item.key && i.type==='question'?{...i,data:{...i.data,poll}}:i));
  }

  private async pages<T extends {publicId:string}>(fetchPage:(cursor?:string)=>Promise<T[]>):Promise<T[]>{
    const all:T[]=[];
    let cursor:string|undefined;
    do {
      const page=await fetchPage(cursor);
      all.push(...page);
      const next=nextCursor(page,50);
      if (!next || next===cursor || this.destroyRef.destroyed) break;
      cursor=next;
    } while(this.windowOpen());
    return all;
  }

  hovered = false;
  private refreshId = 0;
  private liveTimer: ReturnType<typeof setInterval> | undefined;
  private readonly freshTimers = new Map<string, ReturnType<typeof setTimeout>>();

  ngOnInit(): void {
    this.room.pinned$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((item) => {
      this.query.set('');
      this.country.set('');
      this.sort.set('mix');
      this.setKind('all');
      this.prependLive(item);
    });

    void this.reload();

    this.liveTimer = setInterval(() => {
      if (!document.hidden && !this.hovered && !this.windowOpen() && !this.paused() && !this.host.nativeElement.matches(':focus-within')) void this.refresh();
    }, LIVE_INTERVAL_MS);

    this.destroyRef.onDestroy(() => {
      if (this.liveTimer) clearInterval(this.liveTimer);
      for (const timer of this.freshTimers.values()) clearTimeout(timer);
      this.freshTimers.clear();
    });
  }

  async reload(): Promise<void> {
    void this.meta.load().catch(() => undefined);
    await this.refresh();
  }

  private async refresh(): Promise<void> {
    if (this.fetching() && !this.windowOpen()) return;
    const serial = ++this.refreshId;
    this.fetching.set(true);
    const full=this.windowOpen() || this.limit()>MAX_VISIBLE;
    const before = this.items();
    try {
      const [letters, questions, kindness] = await Promise.allSettled([
        full ? this.pages(cursor=>this.api.listPublicLetters({cursor,limit:50})) : this.api.listPublicLetters({ limit: FETCH_LETTERS }),
        full ? this.pages(cursor=>this.api.listQuestions({cursor,limit:50})) : this.api.listQuestions({ limit: FETCH_QUESTIONS }),
        this.api.getKindnessSummary(),
      ]);
      if (this.destroyRef.destroyed || serial!==this.refreshId) return;

      const current = this.items();
      const all = interleaveWall(
        letters.status === 'fulfilled'
          ? letters.value
          : current.filter((item) => item.type === 'letter').map((item) => item.data),
        questions.status === 'fulfilled'
          ? questions.value
          : current.filter((item) => item.type === 'question').map((item) => item.data),
        kindness.status === 'fulfilled'
          ? kindness.value.openRequests
          : current.filter((item) => item.type === 'request').map((item) => item.data),
      );
      const receivedKeys = new Set(all.map((item) => item.key));
      const pinnedDuringRefresh = current.filter(
        (item) => item.pending && !before.includes(item) && !receivedKeys.has(item.key),
      );
      this.items.set([...pinnedDuringRefresh, ...all]);

      if (!this.loading() && !full) {
        const previousKeys = new Set(current.map((item) => item.key));
        for (const item of all) {
          if (!previousKeys.has(item.key)) this.markFresh(item.key);
        }
      }

      const failure = [letters, questions, kindness].find((result) => result.status === 'rejected');
      this.error.set(failure
        ? extractErrorMessage(failure.reason, 'Please check your connection and try again.')
        : null);
    } finally {
      if(serial===this.refreshId){ this.fetching.set(false); this.loading.set(false); }
    }
  }

  viewMore(): void {
    this.limit.update(n => n + MAX_VISIBLE);
    if (this.limit() >= this.filtered().length) void this.refresh();
  }

  setKind(kind: WallKind | 'poll'): void {
    this.limit.set(MAX_VISIBLE);
    this.kind.set(kind);
  }

  isFresh(key: string): boolean {
    return this.freshKeys().has(key);
  }

  hint(code: string): string {
    return KINDNESS_HINTS[code] ?? 'A little warmth would help.';
  }

  openLetter(publicId: string, event?: Event): void {
    event?.stopPropagation();
    void this.router.navigate(['/letters', publicId]);
  }

  openQuestion(publicId: string, event?: Event): void {
    event?.stopPropagation();
    void this.router.navigate(['/perspectives', publicId]);
  }

  openRequest(req: OpenKindnessRequestItem): void {
    this.room.openRequest({
      publicId: req.publicId,
      category: req.category,
      promptNote: req.promptNote,
    });
  }

  async toggleSave(item: WallItem, event: Event): Promise<void> {
    event.stopPropagation();
    if (item.type === 'request') return;
    const letter = item.data;
    try {
      const savedPublicId = letter.savedPublicId
        ? (await this.api.removeSavedMoment(letter.savedPublicId), null)
        : (await this.api.saveMoment(item.type === 'letter' ? 'LETTER' : 'PERSPECTIVE_QUESTION', letter.publicId)).savedPublicId;
      this.items.update((list) =>
        list.map((it) =>
          it.key === item.key && it.type !== 'request'
            ? { ...it, data: { ...it.data, savedPublicId } } as WallItem
            : it,
        ),
      );
      this.toast.show(
        { tone: 'success', title: savedPublicId ? 'Saved to your line' : 'Removed from saved' },
        2500,
      );
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not update saved',
        message: extractErrorMessage(err),
      });
    }
  }

  /** Opens the full wall window (used by the hero CTA). */
  openWholeWall(): void {
    this.query.set('');
    this.country.set('');
    this.sort.set('mix');
    this.setKind('all');
    this.windowOpen.set(true);
    void this.refresh();
  }

  /** Brings the section into view (used after the visitor pins something, so they see it land). */
  expand(): void {
    this.scrollIntoView();
  }

  scrollIntoView(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = window.scrollY + this.host.nativeElement.getBoundingClientRect().top - 90;
    window.scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' });
  }

  private prependLive(item: WallItem): void {
    this.items.update((list) => [item, ...list.filter((existing) => existing.key !== item.key)]);
    this.markFresh(item.key);
  }

  private markFresh(key: string): void {
    const existing = this.freshTimers.get(key);
    if (existing) clearTimeout(existing);
    this.freshKeys.update((set) => {
      const next = new Set(set);
      next.add(key);
      return next;
    });
    const timer = setTimeout(() => {
      this.freshTimers.delete(key);
      this.freshKeys.update((set) => {
        if (!set.has(key)) return set;
        const next = new Set(set);
        next.delete(key);
        return next;
      });
    }, FRESH_MS);
    this.freshTimers.set(key, timer);
  }
}
