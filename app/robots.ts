import type { MetadataRoute } from 'next';
import { getValidatedSiteOrigin, isIndexableSite } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const origin = getValidatedSiteOrigin();
  if (!isIndexableSite() || !origin) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
