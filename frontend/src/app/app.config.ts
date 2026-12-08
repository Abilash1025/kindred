import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { API_INTERCEPTORS, DEMO_MODE } from './core/demo/demo-mode';
import { MetadataService } from './core/services/metadata.service';
import { PushService } from './core/services/push.service';
import { SessionService } from './core/services/session.service';
import { SocketService } from './core/services/socket.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      // The page scrolls itself: tab switches and sheets must not jump the viewport.
      withInMemoryScrolling({
        scrollPositionRestoration: 'disabled',
        anchorScrolling: 'disabled',
      }),
    ),
    // The GitHub Pages build has no server: its interceptor answers API calls with sample data (see demo-mode.ts).
    provideHttpClient(withInterceptors([...API_INTERCEPTORS])),
    provideAppInitializer(async () => {
      const sessionService = inject(SessionService);
      const metadataService = inject(MetadataService);
      const socketService = inject(SocketService);
      const pushService = inject(PushService);

      await Promise.allSettled([
        sessionService.ensureSession(),
        metadataService.load(),
      ]);

      if (!DEMO_MODE) {
        socketService.connect();
      }
      void pushService.refreshStatus();
    }),
  ],
};
