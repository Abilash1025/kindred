import type { HttpInterceptorFn } from '@angular/common/http';
import { demoApiInterceptor } from './demo-api.interceptor';

/** The GitHub Pages build: there is no server, so the app answers its own API calls with sample data. See demo-mode.ts. */
export const DEMO_MODE = true;

export const API_INTERCEPTORS: readonly HttpInterceptorFn[] = [demoApiInterceptor];
