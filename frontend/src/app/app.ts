import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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
export class App {}
