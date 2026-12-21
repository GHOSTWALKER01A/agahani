/**
 * Validates a post-login `?next=` target so it can only point inside this app.
 *
 * Prefix checks such as `startsWith('/') && !startsWith('//')` are not enough: browsers
 * treat `/\evil.com`, `/%09/evil.com` and similar as protocol-relative URLs. Parsing the
 * value against our own origin and comparing origins is the robust check.
 */
export function safeNextPath(
  next: string | null | undefined,
  origin: string,
  fallback = '/',
): string {
  if (!next) return fallback;
  // Reject control characters and backslashes outright; they are never needed in our paths.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  if (!next.startsWith('/') || next.startsWith('//')) return fallback;
  let url: URL;
  try {
    url = new URL(next, origin);
  } catch {
    return fallback;
  }
  if (url.origin !== new URL(origin).origin) return fallback;
  // Never bounce back to the login screen itself.
  if (url.pathname === '/login') return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
