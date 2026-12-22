import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  effect,
  signal,
  untracked,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { LucideX } from '@lucide/angular';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Matches the closing animation in kd-home.css. */
const CLOSE_MS = 240;

let openSheets = 0;

/** Modal sheet: centred card on desktop, bottom sheet with a drag grip on phones. */
@Component({
  selector: 'kd-sheet',
  standalone: true,
  imports: [LucideX],
  host: { '(document:keydown)': 'onKeydown($event)' },
  template: `
    <div class="kd-sheet" [class.is-closing]="closing()" [hidden]="!mounted()">
      <div class="kd-sheet__scrim" (click)="requestClose()"></div>
      <div
        #panel
        class="kd-sheet__panel"
        [class.kd-sheet__panel--wide]="wide()"
        [class.kd-sheet__panel--xl]="xl()"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.aria-label]="label()"
      >
        <span class="kd-sheet__grip" aria-hidden="true" (pointerdown)="onGripDown($event)"><span></span></span>
        <button type="button" class="kd-sheet__close" aria-label="Close" (click)="requestClose()">
          <svg lucideX [size]="20"></svg>
        </button>
        <div #body class="kd-sheet__body">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class SheetComponent implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly envelopes = inject(EnvelopeSurpriseService);

  readonly open = input(false);
  readonly wide = input(false);
  /** Near full-screen workspace: its content manages its own scrolling and padding. */
  readonly xl = input(false);
  readonly label = input('Dialog');
  readonly closed = output<void>();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');

  /** The dialog stays in the page while it plays its closing animation, so both halves of a hand-over are smooth. */
  protected readonly mounted = signal(false);
  protected readonly closing = signal(false);
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  private locked = false;
  private returnFocus: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = this.open();
      untracked(() => {
        if (open) this.onOpened();
        else this.onClosed();
      });
    });
  }

  requestClose(): void {
    this.closed.emit();
  }

  onKeydown(event: KeyboardEvent): void {
    if (!this.open()) return;
    // An envelope surprise sits above the sheet; Esc / Tab belong to it until it closes.
    if (this.envelopes.current()) return;
    if (event.key === 'Escape' && this.panel().nativeElement.querySelector(':popover-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.requestClose();
      return;
    }
    if (event.key === 'Tab') this.trapFocus(event);
  }

  onGripDown(event: PointerEvent): void {
    const panel = this.panel().nativeElement;
    const startY = event.clientY;
    let dy = 0;
    panel.style.transition = 'none';
    const move = (e: PointerEvent) => {
      dy = Math.max(0, e.clientY - startY);
      panel.style.transform = `translateY(${dy}px)`;
    };
    const up = () => {
      this.document.removeEventListener('pointermove', move);
      this.document.removeEventListener('pointerup', up);
      panel.style.transition = '';
      panel.style.transform = '';
      if (dy > 110) this.requestClose();
    };
    this.document.addEventListener('pointermove', move);
    this.document.addEventListener('pointerup', up);
  }

  ngOnDestroy(): void {
    if (this.closeTimer) clearTimeout(this.closeTimer);
    this.unlock();
  }

  private onOpened(): void {
    if (this.closeTimer) clearTimeout(this.closeTimer);
    this.closeTimer = null;
    this.closing.set(false);
    this.mounted.set(true);
    if (!this.locked) {
      this.locked = true;
      openSheets++;
      this.document.documentElement.classList.add('kd-locked');
      const active = this.document.activeElement;
      this.returnFocus = active instanceof HTMLElement ? active : null;
    }
    this.body().nativeElement.scrollTop = 0;
    this.host.nativeElement.removeEventListener('wheel', this.onBackdropWheel, true);
    this.host.nativeElement.addEventListener('wheel', this.onBackdropWheel, { passive: false, capture: true });
    // Focus the dialog itself: screen readers announce it, and touch screens do not draw a focus ring on the close button.
    queueMicrotask(() => this.panel().nativeElement.focus({ preventScroll: true }));
  }

  private onClosed(): void {
    if (this.mounted() && !this.closing()) {
      this.closing.set(true);
      this.closeTimer = setTimeout(() => {
        this.closeTimer = null;
        this.closing.set(false);
        this.mounted.set(false);
      }, CLOSE_MS);
    }
    if (!this.locked) return;
    this.unlock();
    this.returnFocus?.focus({ preventScroll: true });
    this.returnFocus = null;
  }

  private unlock(): void {
    if (!this.locked) return;
    this.locked = false;
    this.host.nativeElement.removeEventListener('wheel', this.onBackdropWheel, true);
    openSheets = Math.max(0, openSheets - 1);
    if (openSheets === 0) this.document.documentElement.classList.remove('kd-locked');
  }

  /** Keep the page still while a sheet is open. Inner panels may still scroll. */
  private readonly onBackdropWheel = (event: WheelEvent): void => {
    const target = event.target;
    if (target instanceof Element) {
      const scroller = this.scrollableAncestor(target);
      if (scroller && this.canScroll(scroller, event.deltaY)) return;
    }
    event.preventDefault();
  };

  /** The nearest box inside this sheet that can actually scroll. */
  private scrollableAncestor(start: Element): HTMLElement | null {
    const stop = this.host.nativeElement;
    let node: Element | null = start;
    while (node && node !== stop) {
      if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight + 2) {
        const overflow = getComputedStyle(node).overflowY;
        if (overflow === 'auto' || overflow === 'scroll') return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  private canScroll(el: HTMLElement, deltaY: number): boolean {
    if (deltaY > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    if (deltaY < 0) return el.scrollTop > 1;
    return false;
  }

  private trapFocus(event: KeyboardEvent): void {
    const nodes = Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null,
    );
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = this.document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
