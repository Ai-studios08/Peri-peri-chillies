import type { Metadata } from 'next';
import { businessConfig } from '@/config/business';

export interface PublicRouteEntry {
  path: string;
  changeFrequency: 'weekly' | 'monthly';
  priority: number;
}

export const PUBLIC_ROUTES: readonly PublicRouteEntry[] = [
  { path: '', changeFrequency: 'weekly', priority: 1.0 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/menu', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/gallery', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/celebrations', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/reservation', changeFrequency: 'monthly', priority: 0.95 },
  { path: '/contact', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/privacy', changeFrequency: 'monthly', priority: 0.3 },
  { path: '/reservation-terms', changeFrequency: 'monthly', priority: 0.3 },
] as const;

const DISALLOWED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  'example.com',
  'www.example.com',
  'periichilliescafe.com',
  'www.periichilliescafe.com',
]);

/**
 * Returns a validated public origin (without trailing slash) when configured,
 * or null in private demo mode / when no real production domain is known.
 */
export function getValidatedSiteOrigin(
  candidate: string | null | undefined = businessConfig.publicDomain ??
    process.env.NEXT_PUBLIC_SITE_URL,
): string | null {
  if (!candidate || typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (DISALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Indexing is enabled ONLY when demoMode is off, public launch is approved,
 * and a valid non-localhost production origin is configured.
 */
export function isIndexableSite(options?: {
  demoMode?: boolean;
  publicLaunchApproved?: boolean;
  publicDomain?: string | null;
}): boolean {
  const demoMode = options?.demoMode ?? businessConfig.demoMode;
  const publicLaunchApproved =
    options?.publicLaunchApproved ?? businessConfig.publicLaunchApproved;
  const origin =
    options && 'publicDomain' in options
      ? getValidatedSiteOrigin(options.publicDomain)
      : getValidatedSiteOrigin();

  return !demoMode && publicLaunchApproved && origin !== null;
}

export function buildPageMetadata(input: {
  title: string;
  description: string;
  path: string;
  useTitleTemplate?: boolean;
}): Metadata {
  const origin = getValidatedSiteOrigin();
  const normalizedPath = input.path === '/' ? '/' : input.path;
  const fullShareTitle = input.useTitleTemplate === false
    ? input.title
    : `${input.title} | ${businessConfig.fullName}, Lucknow`;

  const shareImages = origin
    ? [
        {
          url: `${origin}/images/hero-cafe-spread.webp`,
          width: 1376,
          height: 768,
          alt: 'Illustrative cafe spread for Perii Chillies Ashiyana',
        },
      ]
    : undefined;

  return {
    title:
      input.useTitleTemplate === false
        ? { absolute: input.title }
        : input.title,
    description: input.description,
    ...(origin
      ? {
          alternates: {
            canonical: normalizedPath,
          },
        }
      : {}),
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      siteName: businessConfig.fullName,
      title: fullShareTitle,
      description: input.description,
      ...(origin ? { url: `${origin}${normalizedPath === '/' ? '' : normalizedPath}` } : {}),
      ...(shareImages ? { images: shareImages } : {}),
    },
    twitter: {
      card: shareImages ? 'summary_large_image' : 'summary',
      title: fullShareTitle,
      description: input.description,
      ...(shareImages ? { images: shareImages.map((img) => img.url) } : {}),
    },
  };
}

/**
 * Safely serializes JSON-LD for embedding inside <script type="application/ld+json">.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
