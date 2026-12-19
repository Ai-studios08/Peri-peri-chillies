import { describe, expect, it } from 'vitest';
import {
  PUBLIC_ROUTES,
  buildPageMetadata,
  getValidatedSiteOrigin,
  isIndexableSite,
  serializeJsonLd,
} from '@/lib/seo';

describe('SEO configuration and metadata helpers', () => {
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

  it('keeps site non-indexable unless demoMode is off, launch approved, and domain set', () => {
    expect(
      isIndexableSite({
        demoMode: true,
        publicLaunchApproved: false,
        publicDomain: null,
      }),
    ).toBe(false);

    expect(
      isIndexableSite({
        demoMode: false,
        publicLaunchApproved: true,
        publicDomain: null,
      }),
    ).toBe(false);

    expect(
      isIndexableSite({
        demoMode: false,
        publicLaunchApproved: true,
        publicDomain: 'https://perii-ashiyana.in',
      }),
    ).toBe(true);
  });

  it('generates route-specific OpenGraph metadata without leaking localhost canonicals', () => {
    const meta = buildPageMetadata({
      title: 'Food & Drinks Menu',
      description: 'Explore our dine-in menu.',
      path: '/menu',
    });

    expect(meta.alternates).toBeUndefined();
    expect(meta.openGraph?.title).toContain('Food & Drinks Menu');
    expect(meta.openGraph?.description).toBe('Explore our dine-in menu.');
  });

  it('escapes < characters in serialized JSON-LD and keeps 9 public routes', () => {
    expect(PUBLIC_ROUTES).toHaveLength(9);
    const json = serializeJsonLd({ name: 'Cafe </script>' });
    expect(json).not.toContain('</script>');
    expect(json).toContain('\\u003c/script>');
  });
});
