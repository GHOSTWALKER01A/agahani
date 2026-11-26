import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  transpilePackages: ['@agahani/shared'],
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/backend/:path*', destination: `${API_URL}/api/v1/:path*` }];
  },
};

export default nextConfig;
