import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';
import { filter, take } from 'rxjs';
import { EnvelopeSurpriseComponent } from './shared/components/envelope-surprise.component';
import { MobileDockComponent } from './shared/components/mobile-dock.component';
import { PushPromptBannerComponent } from './shared/components/push-prompt-banner.component';
import { SiteFooterComponent } from './shared/components/site-footer.component';
import { ToastStackComponent } from './shared/components/toast-stack.component';
import { TopBarComponent } from './shared/components/top-bar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    TopBarComponent,
    SiteFooterComponent,
    ToastStackComponent,
    PushPromptBannerComponent,
    MobileDockComponent,
    EnvelopeSurpriseComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** False until the first route (lazy home chunk) has settled, so footer/dock do not flash alone. */
  readonly booted = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter(
          (e): e is NavigationEnd | NavigationCancel | NavigationError =>
            e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError,
        ),
        take(1),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        // Let the kindred page paint once before revealing chrome.
        requestAnimationFrame(() => this.booted.set(true));
      });
  }
}
