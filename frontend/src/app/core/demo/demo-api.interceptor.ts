import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, delay, mergeMap, of, throwError, timer } from 'rxjs';
import { DemoBackend } from './demo-backend';

/** About as long as a quick real request, so loading states and animations still get their moment. */
const LATENCY_MS = 140;

/** The demo's one in-memory "server" for the whole visit. */
@Injectable({ providedIn: 'root' })
export class DemoServer {
  readonly backend = new DemoBackend();
}

/**
 * Answers every /api call from the in-memory demo instead of the network. Everything else (the map file, fonts)
 * goes out as normal. Used only when DEMO_MODE is on, which is the GitHub Pages build.
 */
export const demoApiInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  if (!req.url.startsWith('/api/')) return next(req);

  const result = inject(DemoServer).backend.handle(req.method, req.urlWithParams, req.body);
  // A copy, so the app can never change the demo's data by changing what it was handed.
  const body: unknown = result.body === undefined ? null : structuredClone(result.body);

  if (result.status >= 400) {
    return timer(LATENCY_MS).pipe(
      mergeMap(() =>
        throwError(() => new HttpErrorResponse({ status: result.status, statusText: 'Demo', url: req.url, error: body })),
      ),
    );
  }
  return of(new HttpResponse({ status: result.status, body, url: req.url })).pipe(delay(LATENCY_MS));
};
