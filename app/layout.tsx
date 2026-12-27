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
import { buildGeneralWhatsAppEnquiryUrl } from '@/lib/whatsapp';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { MobileActionBar } from '@/components/layout/MobileActionBar';
import { FloatingWhatsApp } from '@/components/layout/FloatingWhatsApp';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-bricolage',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-dm-sans',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: '700',
  variable: '--font-cormorant',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFF3E2',
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCafeSettings();
  const siteOrigin = getValidatedSiteOrigin();
  const indexable = isIndexableSite({
    publicLaunchApproved: settings.publicLaunchApproved,
  });
  return {
    ...(siteOrigin ? { metadataBase: new URL(siteOrigin) } : {}),
    title: {
      default: 'Perii Chillies – Ashiyana | Food, Coffee & Table Bookings in Lucknow',
      template: '%s | Perii Chillies – Ashiyana, Lucknow',
    },
    description:
      'Visit Perii Chillies – Ashiyana inside Food Park Ashiyana, opposite NABARD, Lucknow. Book a table online or chat on WhatsApp, browse the menu and plan celebrations.',
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      siteName: businessConfig.fullName,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();
  const settings = await getCafeSettings();
  const initialUser = session
    ? {
        name: session.user.name,
        role: session.user.role,
      }
    : null;
  const whatsappUrl = buildGeneralWhatsAppEnquiryUrl({
    whatsappNumber: settings.whatsappNumber,
    whatsappConfirmed: settings.whatsappConfirmed,
  });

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

        <SiteHeader
          initialUser={initialUser}
          whatsappUrl={whatsappUrl}
          phoneE164={settings.phoneE164}
          phoneDisplay={settings.phoneDisplay}
        />

        <main id="main-content" className="min-w-0 flex-1">
          {children}
        </main>

        <SiteFooter
          settings={{
            phoneDisplay: settings.phoneDisplay,
            phoneE164: settings.phoneE164,
            hoursDisplay: settings.hoursDisplay,
            tagline: settings.tagline,
            secondaryTagline: settings.secondaryTagline,
            whatsappUrl,
          }}
        />
        <MobileActionBar phoneE164={settings.phoneE164} whatsappUrl={whatsappUrl} />
        <FloatingWhatsApp whatsappUrl={whatsappUrl} />
      </body>
    </html>
  );
}
