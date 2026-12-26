import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' as const } : {}),
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  // Automatic memoization. `pnpm lint` runs the compiler's diagnostics (eslint-plugin-react-hooks
  // v7), so code it cannot compile safely fails CI rather than silently being skipped. Opt a single
  // component out with a 'use no memo' directive and a tracking comment.
  reactCompiler: true,
  transpilePackages: ['@agahani/shared'],
  poweredByHeader: false,
  // Same-origin proxy to the NestJS API: auth cookies stay first-party and no CORS is needed.
  async rewrites() {
    return [{ source: '/backend/:path*', destination: `${API_URL}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' },
        ],
      },
    ];
  },
};

export default nextConfig;
