export interface FieldError {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly errors: FieldError[] = [],
    public readonly retryAfter?: number,
    /** The API's x-request-id for this call: quote it when reporting a problem. */
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** A message safe to show a person for any error a request or form step can throw. */
export function describeError(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) {
    // Validation libraries throw JSON-ish messages; never show those raw.
    if (err.name === 'ZodError')
      return 'Some details need attention. Check the form and try again.';
    if (err.name === 'TypeError' && /fetch|network/i.test(err.message))
      return 'Could not reach the server. Check your connection and try again.';
    return err.message || 'Something went wrong. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}

const REFRESH_TIMEOUT_MS = 15_000;
const REFRESH_RETRY_MS = 1_000;

let refreshing: Promise<'refreshed' | 'signed-out' | 'unreachable'> | null = null;

/**
 * Only a 401 means the session is over. A dropped connection or a restarting server is not a
 * reason to sign someone out, so that is tried once more: if only the answer was lost, the API
 * sends the same new cookies again for a minute (ROTATION_GRACE_MS in its token.service.ts).
 */
async function requestRefresh() {
  for (let retried = false; ; retried = true) {
    const status = await fetch('/backend/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    }).then(
      (r) => r.status,
      () => 0,
    );
    if (status >= 200 && status < 300) return 'refreshed';
    if (status === 401) return 'signed-out';
    if (retried) return 'unreachable';
    await new Promise((resolve) => setTimeout(resolve, REFRESH_RETRY_MS));
  }
}

/** Renews the session or throws. One refresh at a time, shared by every request that hit a 401. */
async function renewSession(): Promise<void> {
  refreshing ??= requestRefresh().finally(() => {
    setTimeout(() => (refreshing = null), 0);
  });
  const outcome = await refreshing;
  if (outcome === 'signed-out') await expireSession();
  if (outcome === 'unreachable')
    throw new ApiError(503, 'Could not reach the server. Check your connection and try again.');
}

let expiring = false;

/**
 * Ends the browser session after the API refused to renew it: one logout call and one redirect,
 * however many requests hit a 401 at the same moment (each used to POST /auth/logout and set
 * location.href).
 */
async function expireSession(): Promise<never> {
  if (typeof window !== 'undefined' && window.location.pathname !== '/login' && !expiring) {
    expiring = true;
    await fetch('/backend/auth/logout', { method: 'POST', credentials: 'include' }).catch(
      () => undefined,
    );
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?session_expired=1&next=${next}`;
  }
  throw new ApiError(401, 'Your session has expired. Sign in again.');
}

const NO_REFRESH = ['/auth/refresh', '/auth/otp/', '/auth/logout'];

export interface ApiInit extends Omit<RequestInit, 'body'> {
  json?: unknown;
  body?: BodyInit;
  retried?: boolean;
}

export async function apiFetch<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { json, retried, headers, ...rest } = init;
  const hdrs = new Headers(headers);
  hdrs.set('Accept', 'application/json');
  if (json !== undefined && !hdrs.has('Content-Type')) {
    hdrs.set('Content-Type', 'application/json');
  }
  const method = (rest.method ?? 'GET').toUpperCase();
  if (
    method === 'POST' &&
    !hdrs.has('Idempotency-Key') &&
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    hdrs.set('Idempotency-Key', crypto.randomUUID());
  }
  const res = await fetch(`/backend${path}`, {
    ...rest,
    credentials: 'include',
    headers: hdrs,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });

  if (res.status === 401 && !retried && !NO_REFRESH.some((p) => path.startsWith(p))) {
    await renewSession();
    return apiFetch<T>(path, { ...init, retried: true });
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message?: string | string[];
      errors?: FieldError[];
      retryAfter?: number;
    };
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    throw new ApiError(
      res.status,
      message ?? `Request failed (${res.status})`,
      body.errors ?? [],
      body.retryAfter,
      res.headers.get('x-request-id') ?? undefined,
    );
  }
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  return (type.includes('application/json') ? res.json() : res.text()) as Promise<T>;
}

export async function downloadFile(
  path: string,
  fallbackFilename: string,
  retried = false,
): Promise<void> {
  const res = await fetch(`/backend${path}`, { credentials: 'include' });
  if (res.status === 401 && !retried) {
    await renewSession();
    return downloadFile(path, fallbackFilename, true);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    throw new ApiError(
      res.status,
      message ?? `Download failed (${res.status})`,
      [],
      undefined,
      res.headers.get('x-request-id') ?? undefined,
    );
  }
  const cd = res.headers.get('content-disposition') ?? '';
  const nameMatch = cd.match(/filename="?([^";]+)"?/i);
  const filename = nameMatch?.[1]?.trim() || fallbackFilename;
  saveBlob(await res.blob(), filename);
}

/**
 * Saves a Blob as a file download. The link must be in the document for some browsers, and
 * the object URL must outlive the click, so it is revoked a little later rather than at once.
 */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  /** Pass the query's `signal` so superseded requests (typeahead, map panning) are aborted. */
  get: <T>(path: string, init: Pick<RequestInit, 'signal'> = {}) => apiFetch<T>(path, init),
  post: <T>(path: string, json?: unknown) =>
    apiFetch<T>(path, { method: 'POST', json: json ?? {} }),
  patch: <T>(path: string, json: unknown) => apiFetch<T>(path, { method: 'PATCH', json }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
  download: (path: string, fallbackFilename: string) => downloadFile(path, fallbackFilename),
};

/** Builds a query string, dropping empty values. */
export function qs(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    sp.set(k, v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}
