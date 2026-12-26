import { NextResponse, type NextRequest } from 'next/server';

/**
 * Agora voice calls. Its servers use many hosts and ports:
 * https://docs.agora.io/en/introduction/firewall
 */
const AGORA_CONNECT = ['agora.io', 'sd-rtn.com', 'rtnsvc.com', 'rtesvc.com']
  .flatMap((domain) => [`https://*.${domain}:*`, `wss://*.${domain}:*`])
  .join(' ');

function applySecurityHeaders(res: NextResponse, requestId: string) {
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${AGORA_CONNECT}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  res.headers.set('x-request-id', requestId);
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self)');
  res.headers.set('Content-Security-Policy', csp);
  if (process.env.NODE_ENV === 'production') {
    res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return res;
}

/**
 * Route guard (Next 16 "proxy", formerly middleware). Verifies cookie presence, propagates
 * x-request-id correlation, and enforces strict Content Security Policy + security headers.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const hasSession = request.cookies.has('agh_at') || request.cookies.has('agh_rt');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);

  if (pathname === '/login') {
    const forceLogin = request.nextUrl.searchParams.get('session_expired') === '1';
    const res =
      hasSession && !forceLogin
        ? NextResponse.redirect(new URL('/', request.url))
        : NextResponse.next({ request: { headers: requestHeaders } });
    if (forceLogin) {
      res.cookies.delete('agh_at');
      res.cookies.delete('agh_rt');
    }
    return applySecurityHeaders(res, requestId);
  }
  if (!hasSession) {
    const url = new URL('/login', request.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    return applySecurityHeaders(NextResponse.redirect(url), requestId);
  }
  return applySecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    requestId,
  );
}

export const config = {
  matcher: ['/((?!backend|_next/static|_next/image|geo|favicon.ico|robots.txt).*)'],
};
