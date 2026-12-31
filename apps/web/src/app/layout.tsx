import type { Metadata, Viewport } from 'next';
import './globals.css';
import { LanguageProvider } from '@/components/LanguageProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { AssistantWidget } from '@/components/AssistantWidget';

export const viewport: Viewport = {
  themeColor: '#174030',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: 'PAMCH — Punjab Ayurved Medical College & Hospital',
    template: '%s | PAMCH Sri Ganganagar',
  },
  description:
    'Punjab Ayurved Medical College and Hospital (Est. 2008), Hanumangarh Road, Morjandkhari, Sri Ganganagar, Rajasthan. Free Ayurvedic video consultations and pharmacy home delivery.',
  appleWebApp: {
    capable: true,
    title: 'PAMCH Pharmacy',
    statusBarStyle: 'default',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col font-sans">
        <LanguageProvider>
          <AuthProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest-900 focus:px-4 focus:py-2 focus:text-white"
            >
              Skip to main content
            </a>
            <SiteHeader />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <SiteFooter />
            <AssistantWidget />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
