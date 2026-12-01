import { Component, DestroyRef, effect, inject, input, model, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideSearch, LucideX } from '@lucide/angular';

/** How long typing pauses before the wall looks again, so it does not search on every key. */
const TYPING_PAUSE_MS = 300;

/**
 * A search box for the wall: find a card by a word it says. `value` is what the wall is searching for; it follows
 * the box a moment after typing stops, and clearing it shows everything again at once.
 */
@Component({
  selector: 'kd-wall-search',
  standalone: true,
  imports: [FormsModule, LucideSearch, LucideX],
  template: `
    <label class="ws" [class.is-filled]="!!text()">
      <svg lucideSearch class="kd-ic ws__icon" [size]="18"></svg>
      <input
        class="ws__input"
        type="search"
        autocomplete="off"
        spellcheck="false"
        [attr.aria-label]="label()"
        [placeholder]="placeholder()"
        [maxlength]="60"
        [ngModel]="text()"
        (ngModelChange)="typed($event)"
        (keydown.escape)="clear($event)"
      />
      @if (text()) {
        <button type="button" class="ws__clear" aria-label="Clear the search" (click)="clear()">
          <svg lucideX class="kd-ic" [size]="15"></svg>
        </button>
      }
    </label>
  `,
})
export class WallSearchComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly value = model('');
  readonly label = input('Search the wall by a word');
  readonly placeholder = input('Search by a word…');

  /** What is in the box right now (the wall follows it after a short pause). */
  readonly text = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // The same search can be changed from the other place it is shown: the box follows it.
    effect(() => {
      const value = this.value();
      untracked(() => {
        if (value.trim() !== this.text().trim()) this.text.set(value);
      });
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  typed(text: string): void {
    this.text.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.value.set(text.trim()), TYPING_PAUSE_MS);
  }

  clear(event?: Event): void {
    if (!this.text()) return;
    // Escape clears the box; it must not also close the window the box is in.
    event?.stopPropagation();
    clearTimeout(this.timer);
    this.text.set('');
    this.value.set('');
  }
}
