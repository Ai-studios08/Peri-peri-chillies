import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keep production builds within the memory budget of a small host.
  experimental: { cpus: 3 },
  outputFileTracingRoot: path.join(__dirname),
  // Amplify omits Next's own sharp package. Trace the application's separate npm alias
  // and the native image libraries used by the server-side upload handlers.
  outputFileTracingIncludes: {
    '/api/**/media*': ['./node_modules/cafe-image-engine/**/*', './node_modules/@cafe-native/**/*'],
    '/api/**/media/**': ['./node_modules/cafe-image-engine/**/*', './node_modules/@cafe-native/**/*'],
  },
  serverExternalPackages: ['node:sqlite', 'sharp', 'cafe-image-engine', 'pg', '@aws-amplifygen3/db-js', '@aws-sdk/client-s3'],
  images: {
    localPatterns: [{ pathname: '/brand/**' }],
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
          { key: 'Content-Security-Policy', value: "base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'" },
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
      { source: '/reset-password', headers: [...privateHeaders, { key: 'Referrer-Policy', value: 'no-referrer' }] },
      // The media handler checks approval and version before it permits caching.
      { source: '/api/((?!media/).*)', headers: privateHeaders },
      { source: '/api/media/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;
