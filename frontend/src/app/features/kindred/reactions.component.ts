import { LucideHeart, LucideChevronDown } from '@lucide/angular';
import {
  DestroyRef,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { ToastService } from '../../core/services/toast.service';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { WallItem } from '../../core/kindred/wall';

@Component({
  selector: 'kd-reactions',
  imports: [LucideHeart, LucideChevronDown],
  template: `
    @let mine = item().data.reaction?.mine;
    @if (item().data.reaction?.emotions; as emotions) {
      <span class="summary" aria-label="Reactions">
        @for (emotion of emotions.slice(0, 3); track emotion) {
          <span role="img" [attr.aria-label]="label(emotion)" [title]="label(emotion)">{{
            icon(emotion)
          }}</span>
        }
        @if (emotions.length > 3) {
          <small>+{{ emotions.length - 3 }}</small>
        }
      </span>
    }
    <button
      #trigger
      type="button"
      class="trigger"
      [disabled]="busy()"
      [class.chosen]="mine"
      [attr.popovertarget]="menuId"
      [attr.aria-expanded]="expanded()"
      [attr.aria-label]="mine ? 'Change reaction, currently ' + label(mine) : 'React to post'"
    >
      @if (mine) {
        <span class="face">{{ icon(mine) }}</span><svg lucideChevronDown [size]="14"></svg>
      } @else {
        <svg lucideHeart [size]="16"></svg> React
      }
    </button>
    <div
      #menu
      [id]="menuId"
      popover="auto"
      class="picker"
      role="group"
      aria-label="Choose a reaction"
      (toggle)="onToggle()"
    >
      @for (choice of choices; track choice.id) {
        <button
          type="button"
          (click)="choose(choice.id)"
          [attr.aria-label]="choice.label"
          [attr.aria-pressed]="mine === choice.id"
        >
          {{ choice.icon }}
          <span aria-hidden="true">{{ mine === choice.id ? 'Remove' : choice.label }}</span>
        </button>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
      }
      .summary {
        display: flex;
        align-items: center;
        position: absolute;
        right: 0;
        top: 1px;
      }
      .summary span {
        display: grid;
        place-items: center;
        background: white;
        box-shadow: 0 1px 4px #1f2a4422;
        border-radius: 50%;
        font-size: 14px;
        width: 22px;
        height: 22px;
        margin-left: -4px;
      }
      .summary small {
        color: var(--ink-soft);
        font-size: 11px;
        margin-left: 3px;
      }
      .trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 0 11px;
        border: 1px solid var(--blush);
        border-radius: 99px;
        min-height: 38px;
        color: var(--burgundy);
        font: 600 13px var(--font-body);
        background: white;
        transition:
          background 0.18s,
          border-color 0.18s;
      }
      .trigger:is(:hover, [aria-expanded='true'], .chosen) {
        background: var(--tone-1);
        border-color: var(--burgundy);
      }
      .trigger svg {
        transition: transform 0.2s;
      }
      .trigger:hover svg {
        transform: scale(1.13);
      }
      .face {
        font-size: 18px;
      }
      .picker {
        position: fixed;
        inset: auto;
        margin: 0;
        padding: 5px;
        border: 1px solid var(--blush);
        border-radius: 44px;
        background: white;
        box-shadow:
          0 10px 30px #1f2a4424,
          0 2px 5px #7a1f3d14;
        overflow: visible;
      }
      .picker:popover-open {
        display: flex;
      }
      .picker button {
        position: relative;
        display: grid;
        place-items: center;
        width: min(15vw, 46px);
        height: 44px;
        border-radius: 50%;
        font-size: 23px;
        line-height: 1;
        transition: transform 0.18s;
      }
      .picker button span {
        display: none;
        position: absolute;
        bottom: calc(100% + 7px);
        white-space: nowrap;
        color: white;
        background: var(--navy);
        border-radius: 20px;
        padding: 6px 10px;
        font: 600 12px var(--font-body);
      }
      .picker button:first-child span {
        left: 0;
      }
      .picker button:last-child span {
        right: 0;
      }
      .picker [aria-pressed='true'] {
        background: var(--tone-1);
      }
      .picker button:is(:hover, :focus-visible) {
        transform: translateY(-4px) scale(1.1);
      }
      .picker button:is(:hover, :focus-visible) span {
        display: block;
      }
      @media (max-width: 800px) {
        .trigger {
          min-height: 40px;
          padding: 0 8px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .picker button,
        .trigger,
        .trigger svg {
          transition: none;
        }
      }
    `,
  ],
})
export class ReactionsComponent {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly menu = viewChild.required<ElementRef<HTMLElement>>('menu');
  readonly item = input.required<WallItem>();
  readonly changed = output<string | null>();
  readonly busy = signal(false);
  readonly expanded = signal(false);
  readonly choices = [
    { id: 'love', icon: '❤️', label: 'Love' },
    { id: 'hug', icon: '🤗', label: 'Hug' },
    { id: 'smile', icon: '🌻', label: 'Made my day' },
    { id: 'thanks', icon: '🙏', label: 'Thank you' },
    { id: 'strength', icon: '💪', label: 'Stay strong' },
    { id: 'support', icon: '🫶', label: 'I’m with you' },
  ];

  icon(value?: string | null): string {
    return this.choices.find((choice) => choice.id === value)?.icon ?? '';
  }

  private static nextId = 0;
  readonly menuId = 'wall-reactions-' + ReactionsComponent.nextId++;
  private readonly destroyRef = inject(DestroyRef);

  label(value: string) {
    return this.choices.find((choice) => choice.id === value)?.label;
  }

  onToggle(): void {
    const menu = this.menu().nativeElement;
    this.expanded.set(menu.matches(':popover-open'));
    if (!this.expanded()) return;
    const trigger = this.trigger().nativeElement;
    const rect = trigger.getBoundingClientRect();
    menu.style.left =
      Math.max(
        6,
        Math.min(
          document.documentElement.clientWidth - menu.offsetWidth - 6,
          rect.left + (rect.width - menu.offsetWidth) / 2,
        ),
      ) + 'px';
    menu.style.top =
      (rect.top > menu.offsetHeight + 48 ? rect.top - menu.offsetHeight - 8 : rect.bottom + 8) +
      'px';
    const events = new AbortController();
    const unregister = this.destroyRef.onDestroy(() => events.abort());
    document.addEventListener(
      'scroll',
      () => {
        if (Math.abs(trigger.getBoundingClientRect().top - rect.top) > 8) menu.hidePopover();
      },
      { capture: true, signal: events.signal },
    );
    window.addEventListener('resize', () => menu.hidePopover(), { signal: events.signal });
    menu.addEventListener(
      'beforetoggle',
      () => {
        events.abort();
        unregister();
      },
      { once: true },
    );
    (
      menu.querySelector<HTMLButtonElement>('[aria-pressed=true]') ?? menu.querySelector('button')
    )?.focus({ preventScroll: true });
  }

  async choose(value: string): Promise<void> {
    const item = this.item();
    const emotion = value === item.data.reaction?.mine ? 'remove' : value;
    this.menu().nativeElement.hidePopover();
    this.trigger().nativeElement.focus({ preventScroll: true });
    this.busy.set(true);
    try {
      const response = await this.api.react(item.type, item.data.publicId, emotion);
      this.changed.emit(response.emotion);
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not save reaction',
        message: extractErrorMessage(err),
      });
    } finally {
      this.busy.set(false);
    }
  }
}
