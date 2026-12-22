import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { KindredApiService } from '../../core/services/kindred-api.service';
import type { PollResult } from '../../core/models/kindred.models';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';

@Component({
  selector: 'kd-poll',
  template: `
    <fieldset [attr.aria-busy]="busy()">
      <legend>{{ result().multiple ? 'Select all that apply' : 'Choose one' }}</legend>
      @for (option of result().options; track $index; let i = $index) {
        <label [class.chosen]="result().selected.includes(i)">
          <span class="fill" [style.width.%]="percentages()[i]"></span>
          <input
            [type]="result().multiple ? 'checkbox' : 'radio'"
            [name]="group"
            [checked]="result().selected.includes(i)"
            (change)="choose(i, $event)"
          />
          <span>{{ option }}</span><b>{{ percentages()[i] }}%</b>
        </label>
      }
      <div class="summary">
        <span aria-live="polite">{{
          busy() ? 'Saving…' : result().voters + (result().voters === 1 ? ' voter' : ' voters')
        }}</span>
        @if (result().selected.length) {
          <button type="button" (click)="save([])">Withdraw</button>
        }
      </div>
      @if (error()) {
        <small role="alert">{{ error() }}</small>
      }
    </fieldset>
  `,
  styles: [
    `
      :host {
        display: block;
        position: relative;
        z-index: 2;
        margin: 14px 0;
        color: #1f2a44;
      }
      fieldset {
        border: 0;
        padding: 0;
        margin: 0;
        min-width: 0;
      }
      legend,
      .summary {
        float: none;
        font-weight: 600;
        font-size: 13px;
        margin-bottom: 6px;
      }
      label,
      .summary {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      label {
        cursor: pointer;
        position: relative;
        overflow: hidden;
        background: var(--surface);
        border: 1px solid transparent;
        border-radius: 12px;
        margin: 7px 0;
        padding: 10px 12px;
        font-size: 14px;
      }
      label:hover,
      .chosen {
        border-color: #7a1f3d;
      }
      label > :not(.fill) {
        position: relative;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      label:focus-within {
        outline: 2px solid var(--burgundy);
        outline-offset: 2px;
      }
      label .fill {
        pointer-events: none;
      }
      @media (max-width: 500px) {
        label {
          gap: 7px;
          padding: 10px 8px;
          font-size: 13px;
        }
      }
      label b {
        flex: none;
      }
      input {
        accent-color: #7a1f3d;
        width: 17px;
        height: 17px;
        flex: none;
      }
      label .fill {
        position: absolute;
        inset: 0 auto 0 0;
        background: var(--tone-1);
        transition: width 0.3s;
      }
      b,
      .summary button {
        margin-left: auto;
      }
      .summary {
        color: #606e80;
        font-weight: 400;
      }
      button,
      small {
        color: #7a1f3d;
      }
      button {
        text-decoration: underline;
        padding: 6px;
      }
    `,
  ],
})
export class PollComponent {
  private static next = 0;
  readonly group = 'ballot-' + PollComponent.next++;
  private readonly api = inject(KindredApiService);
  readonly publicId = input.required<string>();
  readonly poll = input.required<PollResult>();
  readonly updated = output<PollResult>();
  readonly result = linkedSignal(() => this.poll());
  readonly error = signal('');
  readonly busy = signal(false);
  readonly percentages = computed(() =>
    this.result().counts.map((count) =>
      Math.round((100 * count) / Math.max(1, this.result().voters)),
    ),
  );

  choose(index: number, event: Event): void {
    const poll = this.result();
    const choices = new Set(poll.multiple ? poll.selected : []);
    if ((event.target as HTMLInputElement).checked) choices.add(index);
    else choices.delete(index);
    void this.save([...choices]);
  }

  private queued: number[] | null = null;

  async save(choices: number[]): Promise<void> {
    const publicId = this.publicId();
    let confirmed = this.result();
    this.result.set({ ...confirmed, selected: choices });
    this.error.set('');
    // Multiple taps can arrive before the first response. Only send the newest pending selection.
    this.queued = choices;
    if (this.busy()) return;
    this.busy.set(true);
    try {
      while (this.queued !== null) {
        const next = this.queued;
        this.queued = null;
        try {
          confirmed = await this.api.vote(publicId, next);
        } catch (err) {
          if (this.queued === null)
            this.error.set(extractErrorMessage(err, 'Could not save your selection.'));
        }
      }
      if (this.publicId() === publicId) {
        this.result.set(confirmed);
        this.updated.emit(confirmed);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
