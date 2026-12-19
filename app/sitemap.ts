import type { MetadataRoute } from 'next';
import {
  PUBLIC_ROUTES,
  getValidatedSiteOrigin,
  isIndexableSite,
} from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getValidatedSiteOrigin();
  if (!isIndexableSite() || !origin) {
    return [];
  }

  return PUBLIC_ROUTES.map((route) => ({
    url: `${origin}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
