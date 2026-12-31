import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Punjab Ayurved College's Pharmacy — PAMCH",
    short_name: 'PAMCH Pharmacy',
    description:
      'Free Ayurvedic video consultations and batch-tracked medicine home delivery from Sri Ganganagar, Rajasthan.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF6EE',
    theme_color: '#174030',
    orientation: 'portrait-primary',
    lang: 'en',
    icons: [
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pamch-logo.png?v=2',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
