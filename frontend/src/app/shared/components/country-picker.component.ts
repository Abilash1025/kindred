import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { LucideCheck, LucideMapPin, LucideSearch } from '@lucide/angular';
import { type CountryOption, searchCountries } from '../../core/kindred/world';
import { MetadataService } from '../../core/services/metadata.service';
import { SessionService } from '../../core/services/session.service';

const ANYWHERE = 'ANY';
let nextId = 0;

/**
 * A searchable country field. Type a few letters, pick with the mouse or arrow keys.
 * `anywhere` adds a "Anywhere in the world" choice (value "ANY") for audiences; `remember` stores the pick as the
 * visitor's own country so they are never asked twice.
 */
@Component({
  selector: 'kd-country-picker',
  standalone: true,
  imports: [LucideCheck, LucideMapPin, LucideSearch],
  template: `
    <div class="world-combo cp" [class.is-invalid]="invalid()" (focusout)="onFocusOut($event)">
      <label class="kd-search world-combo__box cp__box">
        <svg lucideMapPin class="kd-ic" [size]="20"></svg>
        <input
          type="text"
          role="combobox"
          autocomplete="off"
          maxlength="40"
          [attr.aria-label]="label()"
          aria-autocomplete="list"
          [attr.aria-controls]="listId"
          [attr.aria-expanded]="open()"
          [attr.aria-required]="required()"
          [attr.aria-invalid]="invalid()"
          [attr.aria-activedescendant]="open() && options().length ? listId + '-' + options()[active()].code : null"
          [placeholder]="placeholder()"
          [value]="shown()"
          (input)="onType($any($event.target).value)"
          (focus)="onFocus($event)"
          (keydown.arrowdown)="move(1, $event)"
          (keydown.arrowup)="move(-1, $event)"
          (keydown.enter)="pickActive($event)"
          (keydown.escape)="open.set(false)"
        />
        @if (value() && !open()) {
          <svg lucideCheck class="kd-ic cp__ok" [size]="18"></svg>
        } @else {
          <svg lucideSearch class="kd-ic cp__find" [size]="18"></svg>
        }
      </label>
      @if (open()) {
        <ul class="world-combo__list" role="listbox" [id]="listId" [attr.aria-label]="label()">
          @for (o of options(); track o.code; let i = $index) {
            <li role="option" [id]="listId + '-' + o.code" [attr.aria-selected]="i === active()" [class.is-active]="i === active()">
              <button type="button" tabindex="-1" (mousedown)="$event.preventDefault()" (click)="choose(o.code)">
                <span>{{ o.name }}</span>
              </button>
            </li>
          } @empty {
            <li class="world-combo__empty">No country matches “{{ query() }}”.</li>
          }
        </ul>
      }
    </div>
  `,
})
export class CountryPickerComponent {
  private readonly meta = inject(MetadataService);
  private readonly session = inject(SessionService);

  /** Selected country code; '' means none yet. */
  readonly value = input('');
  readonly label = input('Country');
  readonly placeholder = input('Start typing a country…');
  readonly anywhere = input(false);
  /** What the "anywhere" choice is called, for example "Every country" in a filter. */
  readonly anywhereLabel = input('Anywhere in the world');
  readonly required = input(false);
  readonly remember = input(false);
  /** Shown in red when the form tried to send without a country. */
  readonly invalid = input(false);
  readonly valueChange = output<string>();

  readonly listId = `cp-list-${nextId++}`;
  readonly query = signal('');
  readonly open = signal(false);
  readonly active = signal(0);

  private readonly all = computed<CountryOption[]>(() => {
    const countries = this.meta.metadata()?.countries ?? [];
    const list = countries
      .filter((c) => c.code !== ANYWHERE)
      .map((c) => ({ code: c.code, name: c.name, count: 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return this.anywhere() ? [{ code: ANYWHERE, name: this.anywhereLabel(), count: 0 }, ...list] : list;
  });

  readonly options = computed(() => {
    const matches = searchCountries(this.all(), this.query(), 8);
    // searchCountries sorts a blank query by count then name, which is name order here; keep "Anywhere" first.
    return this.anywhere() && !this.query().trim() ? [this.all()[0], ...matches.filter((o) => o.code !== ANYWHERE)].slice(0, 8) : matches;
  });

  readonly shown = computed(() => (this.open() ? this.query() : this.nameOf(this.value())));

  constructor() {
    // Fill in the saved country once the session is known, if the form has not been given one.
    effect(() => {
      const saved = this.session.session()?.preferredRegion;
      if (this.remember() && saved && !this.value()) this.valueChange.emit(saved);
    });
  }

  nameOf(code: string): string {
    if (!code) return '';
    if (code === ANYWHERE) return this.anywhereLabel();
    return this.meta.countryName(code);
  }

  onFocus(event: FocusEvent): void {
    this.query.set('');
    this.active.set(0);
    this.open.set(true);
    (event.target as HTMLInputElement).select();
  }

  onType(text: string): void {
    this.query.set(text);
    this.active.set(0);
    this.open.set(true);
  }

  move(step: number, event: Event): void {
    event.preventDefault();
    this.open.set(true);
    const count = this.options().length;
    if (count > 0) this.active.update((i) => (i + step + count) % count);
  }

  pickActive(event: Event): void {
    const choice = this.options()[this.active()];
    if (!this.open() || !choice) return;
    event.preventDefault();
    this.choose(choice.code);
  }

  choose(code: string): void {
    this.open.set(false);
    this.query.set('');
    this.valueChange.emit(code);
    if (this.remember() && code && code !== ANYWHERE) {
      this.session.updatePreferences({ preferredRegion: code }).catch((err: unknown) => {
        // The pick still counts for this question; only the "remember me" part failed.
        console.warn('[kindred] could not save the country preference', err);
      });
    }
  }

  onFocusOut(event: FocusEvent): void {
    const box = event.currentTarget as HTMLElement;
    if (!box.contains(event.relatedTarget as Node | null)) {
      this.open.set(false);
      this.query.set('');
    }
  }
}
