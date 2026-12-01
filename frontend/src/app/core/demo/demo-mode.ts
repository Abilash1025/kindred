import type { HttpInterceptorFn } from '@angular/common/http';
import { kindredApiInterceptor } from '../interceptors/kindred-api.interceptor';

/**
 * The one place the GitHub Pages build differs from a normal build. The Pages build swaps this whole file for
 * demo-mode.pages.ts (angular.json, configuration "pages"), so the demo's sample data and fake server exist only there.
 *
 * DEMO_MODE is true only in the Pages build, which has no server and runs on sample data.
 */
export const DEMO_MODE = false;

/** What the app's HTTP client runs every request through. */
export const API_INTERCEPTORS: readonly HttpInterceptorFn[] = [kindredApiInterceptor];
