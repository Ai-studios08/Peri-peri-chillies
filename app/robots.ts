import type { MetadataRoute } from 'next';
import { getCafeSettings } from '@/lib/repositories/content';
import {
  PRIVATE_DISALLOW_PATHS,
  getValidatedSiteOrigin,
  isIndexableSite,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = getValidatedSiteOrigin();
  const settings = await getCafeSettings();
  if (!isIndexableSite({ publicLaunchApproved: settings.publicLaunchApproved }) || !origin) {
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
      disallow: [...PRIVATE_DISALLOW_PATHS],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
