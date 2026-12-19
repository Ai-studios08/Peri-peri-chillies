import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ['node:sqlite', 'sharp'],
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async headers() {
    const privateHeaders = [
      { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ];
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      { source: '/admin/:path*', headers: privateHeaders },
      { source: '/account/:path*', headers: privateHeaders },
      {
        source: '/reservations/:path*',
        headers: [
          ...privateHeaders,
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      { source: '/login', headers: privateHeaders },
      { source: '/register', headers: privateHeaders },
      { source: '/forgot-password', headers: privateHeaders },
      { source: '/reset-password', headers: privateHeaders },
      { source: '/api/:path*', headers: privateHeaders },
    ];
  },
};

export default nextConfig;
