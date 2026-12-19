import type { MetadataRoute } from 'next';
import { getCafeSettings } from '@/lib/repositories/content';
import {
  PUBLIC_ROUTES,
  getValidatedSiteOrigin,
  isIndexableSite,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getValidatedSiteOrigin();
  const settings = getCafeSettings();
  if (!isIndexableSite({ publicLaunchApproved: settings.publicLaunchApproved }) || !origin) {
    return [];
  }

  return PUBLIC_ROUTES.map((route) => ({
    url: `${origin}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
