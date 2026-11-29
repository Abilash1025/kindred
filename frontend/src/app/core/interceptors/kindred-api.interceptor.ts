import { HttpInterceptorFn } from '@angular/common/http';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (typeof err === 'object' && err !== null && 'error' in err) {
    const inner = (err as { error?: unknown }).error;
    if (typeof inner === 'object' && inner !== null && 'message' in inner) {
      const msg = (inner as { message?: unknown }).message;
      if (Array.isArray(msg) && msg.length > 0) {
        return String(msg[0]);
      }
      if (typeof msg === 'string' && msg.trim().length > 0) {
        return msg;
      }
    }
  }
  return fallback;
}

export const kindredApiInterceptor: HttpInterceptorFn = (req, next) => {
  const isMutating = !SAFE_METHODS.has(req.method.toUpperCase());
  const csrfToken = readCookie('kindred_csrf') || sessionStorage.getItem('knd_csrf');

  const updatedReq = req.clone({
    withCredentials: true,
    ...(isMutating && csrfToken
      ? {
          setHeaders: {
            'X-Kindred-Csrf': csrfToken,
          },
        }
      : {}),
  });

  return next(updatedReq);
};
