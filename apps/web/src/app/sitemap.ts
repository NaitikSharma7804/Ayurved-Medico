import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.pamch.in';
  const routes = [
    '',
    '/about',
    '/academics',
    '/admissions',
    '/hospital',
    '/free-consultation',
    '/pharmacy',
    '/ncism',
    '/committees',
    '/notices',
    '/contact',
    '/prescriptions/verify',
    '/legal/privacy',
    '/legal/terms',
    '/legal/medical-disclaimer',
  ];
  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/notices' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : 0.7,
  }));
}
