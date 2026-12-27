import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PRIVATE_DISALLOW_PATHS,
  PUBLIC_ROUTES,
  buildPageMetadata,
  getValidatedSiteOrigin,
  isIndexableSite,
  serializeJsonLd,
} from '@/lib/seo';

describe('SEO configuration and metadata helpers', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('rejects null, localhost, and placeholder domains as production origins', () => {
    expect(getValidatedSiteOrigin(null)).toBeNull();
    expect(getValidatedSiteOrigin('')).toBeNull();
    expect(getValidatedSiteOrigin('http://localhost:3000')).toBeNull();
    expect(getValidatedSiteOrigin('https://example.com')).toBeNull();
    expect(getValidatedSiteOrigin('https://periichilliescafe.com')).toBeNull();
    expect(getValidatedSiteOrigin('https://ashiyana.cafe.example.org/')).toBe(
      'https://ashiyana.cafe.example.org',
    );
  });

  it('keeps site non-indexable unless launch is approved AND a real domain is set', () => {
    expect(
      isIndexableSite({
        publicLaunchApproved: false,
        publicDomain: 'https://perii-ashiyana.in',
      }),
    ).toBe(false);

    expect(
      isIndexableSite({
        publicLaunchApproved: true,
        publicDomain: null,
      }),
    ).toBe(false);

    expect(
      isIndexableSite({
        publicLaunchApproved: true,
        publicDomain: 'https://perii-ashiyana.in',
      }),
    ).toBe(true);
  });

  it('generates route-specific metadata without leaking localhost canonicals', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3000');
    const meta = buildPageMetadata({
      title: 'Food & Drinks Menu',
      description: 'Explore our dine-in menu.',
      path: '/menu',
    });

    expect(meta.alternates).toBeUndefined();
    expect(meta.openGraph?.title).toContain('Food & Drinks Menu');
    expect(meta.openGraph?.description).toBe('Explore our dine-in menu.');
  });

  it('builds a canonical URL when a deployment origin is configured', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://cafe.amplify.app');
    const page = buildPageMetadata({ title: 'Menu', description: 'Food', path: '/menu' });
    expect(page.alternates?.canonical).toBe('/menu');
  });

  it('escapes < in JSON-LD, keeps 9 public routes, and disallows private paths', () => {
    expect(PUBLIC_ROUTES).toHaveLength(9);
    expect(PRIVATE_DISALLOW_PATHS).toContain('/admin');
    expect(PRIVATE_DISALLOW_PATHS).toContain('/reservations');
    const json = serializeJsonLd({ name: 'Cafe </script>' });
    expect(json).not.toContain('</script>');
    expect(json).toContain('\\u003c/script>');
  });
});
