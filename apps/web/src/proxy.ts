import { NextResponse, type NextRequest } from 'next/server';

/**
 * Agora voice calls. Its servers use many hosts and ports:
 * https://docs.agora.io/en/introduction/firewall
 */
const AGORA_CONNECT = ['agora.io', 'sd-rtn.com', 'rtnsvc.com', 'rtesvc.com']
  .flatMap((domain) => [`https://*.${domain}:*`, `wss://*.${domain}:*`])
  .join(' ');

/** Next 16 proxy enforcing baseline CSP, framing protection, and correlation headers on agahani.in. */
export function proxy(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);

  // Only the page that answers a call may use the microphone and reach Agora.
  const isCall = request.nextUrl.pathname.startsWith('/call/');

  const scriptSrc =
    process.env.NODE_ENV === 'production'
      ? "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com";

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  const csp = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    `connect-src 'self' https://challenges.cloudflare.com${isCall ? ` ${AGORA_CONNECT}` : ''}`,
    ...(isCall ? ["worker-src 'self' blob:"] : []),
    'frame-src https://challenges.cloudflare.com',
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  res.headers.set('x-request-id', requestId);
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set(
    'Permissions-Policy',
    `camera=(), microphone=(${isCall ? 'self' : ''}), geolocation=(self)`,
  );
  res.headers.set('Content-Security-Policy', csp);
  if (process.env.NODE_ENV === 'production') {
    res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return res;
}

export const config = {
  matcher: [
    '/((?!backend|_next/static|_next/image|images|geo|favicon.ico|robots.txt|sitemap.xml).*)',
  ],
};
