import type { Metadata, Viewport } from 'next';
import {
  Bricolage_Grotesque,
  Cormorant_Garamond,
  DM_Sans,
} from 'next/font/google';
import './globals.css';
import { businessConfig } from '@/config/business';
import { getCurrentSession } from '@/lib/auth/session';
import { getCafeSettings } from '@/lib/repositories/content';
import { getValidatedSiteOrigin, isIndexableSite } from '@/lib/seo';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { MobileActionBar } from '@/components/layout/MobileActionBar';
import { FloatingWhatsApp } from '@/components/layout/FloatingWhatsApp';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFF3E2',
};

const siteOrigin = getValidatedSiteOrigin();
const indexable = isIndexableSite();

export const metadata: Metadata = {
  ...(siteOrigin ? { metadataBase: new URL(siteOrigin) } : {}),
  title: {
    default: 'Perii Chillies Cafe | Food, Coffee & Good Vibes in Ashiyana, Lucknow',
    template: '%s | Perii Chillies – Ashiyana, Lucknow',
  },
  description:
    'Visit Perii Chillies – Ashiyana inside Food Park Ashiyana, opposite NABARD, Lucknow. Flavourful cafe bites, coffee, open-air seating and easy WhatsApp table requests.',
  robots: indexable
    ? { index: true, follow: true }
    : { index: false, follow: false },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: businessConfig.fullName,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();
  const settings = getCafeSettings();
  const initialUser = session
    ? {
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }
    : null;
  const whatsappUrl = buildWhatsAppUrl(
    'Hello Perii Chillies! 🌶️ I found your website and had a quick question about visiting Ashiyana.',
    {
      whatsappNumber: settings.whatsappNumber,
      demoMode: settings.demoMode,
      whatsappConfirmed: settings.whatsappConfirmed,
      allowDemoPreview: settings.allowDemoWhatsappPreview,
    },
  );

  return (
    <html
      lang="en-IN"
      className={`${bricolage.variable} ${dmSans.variable} ${cormorant.variable}`}
    >
      <body className="paper-grain min-h-dvh flex flex-col bg-cream text-charcoal antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-chilli focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-warm-white"
        >
          Skip to main content
        </a>

        <SiteHeader initialUser={initialUser} />

        <main id="main-content" className="flex-1 pb-20 md:pb-0">
          {children}
        </main>

        <SiteFooter
          settings={{
            phoneDisplay: settings.phoneDisplay,
            phoneE164: settings.phoneE164,
            hoursDisplay: settings.hoursDisplay,
            tagline: settings.tagline,
            secondaryTagline: settings.secondaryTagline,
            demoMode: settings.demoMode,
          }}
        />
        <MobileActionBar phoneE164={settings.phoneE164} />
        <FloatingWhatsApp whatsappUrl={whatsappUrl} />
      </body>
    </html>
  );
}
