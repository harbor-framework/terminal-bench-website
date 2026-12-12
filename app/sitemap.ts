import type { MetadataRoute } from 'next';

import { blog } from '@/lib/source';

const SITE_URL = 'https://www.tbench.ai';

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = blog.getPages().map((page) => ({
    url: `${SITE_URL}${page.url}`,
    lastModified: new Date(page.data.date),
  }));

  return [
    { url: `${SITE_URL}/` },
    { url: `${SITE_URL}/run` },
    { url: `${SITE_URL}/benchmarks` },
    { url: `${SITE_URL}/contributors` },
    { url: `${SITE_URL}/news` },
    ...posts,
  ];
}
