import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about-kindred',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="container py-5" style="max-width: 54rem;">
      <div class="knd-eyebrow mb-2">About Kindred</div>
      <h1 class="display-6 fw-bold mb-2">Different lives. Shared feelings. One world.</h1>
      <p class="knd-handwritten mb-4">Written for moments when noise isn’t what you need.</p>

      <div class="knd-letter-sheet p-4 p-lg-5 mb-4">
        <p class="mb-3">
          Modern social networks reward performance—profiles, follower counts, viral outrage, and
          endless feeds competing for attention. Kindred was built as the opposite: a quiet room
          with warm paper and honest strangers.
        </p>
        <p class="mb-3">
          When you strip away usernames, status, and algorithms, something remarkably gentle
          remains. People across oceans still worry about the same midnight doubts, celebrate the
          same quiet victories, and carry wisdom shaped by entirely different lives.
        </p>
        <p class="mb-0">
          Every letter, every kindness message, and every perspective on Kindred comes from a real
          human being taking a quiet minute to speak to another human being.
        </p>
      </div>

      <div class="d-flex flex-wrap gap-3">
        <a routerLink="/letters/write" class="btn knd-btn-cta">Write an anonymous letter</a>
        <a routerLink="/kindness" class="btn knd-btn-outline-plum">Visit A Little Kindness</a>
        <a routerLink="/perspectives" class="btn knd-btn-outline-plum">Borrow My Perspective</a>
      </div>
    </div>
  `,
})
export class AboutKindredComponent {}
