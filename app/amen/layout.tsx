import type { Metadata } from "next"
import { Inter, Poppins } from "next/font/google"
import { NextIntlClientProvider } from 'next-intl'
import { cookies } from 'next/headers'
import { Header } from "@/components/amen/header"
import { Footer } from "@/components/amen/footer"
import { AmenWhatsAppButton } from "@/components/amen/whatsapp-button"
import { GoogleAnalytics } from "@/components/analytics/google-analytics"
import { AmenStructuredData } from "@/components/amen/structured-data"
import { AuthSessionProvider } from "@/components/auth-session-provider"
import { getFcrSiteUrl } from "@/lib/amen-host"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import "../styles/hide-page-scrollbar.css"
import "./globals.css"

const amenSans = Inter({
  subsets: ["latin"],
  variable: "--font-amen-sans",
  display: "swap",
})

const amenDisplay = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-amen-display",
  display: "swap",
})

// Force dynamic rendering to read cookies on each request
export const dynamic = 'force-dynamic'

const ga4Id = process.env.NEXT_PUBLIC_GA4_AMEN_ID || ""

export const metadata: Metadata = {
  title: {
    default: "Amen Global Assistance - Cabinet de Conseil et d'Assistance Mandataire",
    template: "%s | Amen Global Assistance"
  },
  description: "Zéro casse-tête. Gestion du parcours de A à Z : du transfert bancaire jusqu'au coup de clé. Expertise pointue sur les incitations fiscales (Électrique/Hybride) et sécurisation totale contre les risques d'homologation et de douane.",
  keywords: [
    "amen global assistance",
    "conseil automobile Tunisie",
    "assistance mandataire",
    "homologation véhicule",
    "douane Tunisie",
    "véhicule électrique Tunisie",
    "FCR Tunisie",
    "import automobile"
  ],
  authors: [{ name: "Amen Global Assistance" }],
  creator: "Amen Global Assistance",
  publisher: "Amen Global Assistance",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/amen/logo/icons/favicon-48x48.png?v=3", sizes: "48x48", type: "image/png" },
      { url: "/amen/logo/icons/favicon-96x96.png?v=3", sizes: "96x96", type: "image/png" },
      { url: "/amen/logo/icons/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/amen/logo/icons/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
    shortcut: ["/amen/logo/icons/icon-192.png?v=3"],
  },
  metadataBase: new URL(getFcrSiteUrl()),
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: getFcrSiteUrl(),
    siteName: "Amen Global Assistance",
    title: "Amen Global Assistance - Cabinet de Conseil Automobile",
    description: "Gestion complète du parcours d'import automobile : du transfert bancaire jusqu'au coup de clé.",
    images: [
      {
        url: '/amen/og-image.jpg',
        width: 1200,
        height: 630,
        alt: "Amen Global Assistance",
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Amen Global Assistance - Conseil Automobile",
    description: "Gestion complète du parcours d'import automobile en Tunisie.",
    images: ['/amen/og-image.jpg'],
  },
  robots: isSearchIndexingEnabled()
    ? {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      }
    : {
        index: false,
        follow: false,
        noarchive: true,
        nosnippet: true,
        noimageindex: true,
      },
}

async function getLocaleMessages(locale: string) {
  const validLocale = ['fr', 'en', 'ar'].includes(locale) ? locale : 'fr'

  // Import dynamique des messages Amen (expertise TRE LF 2026, etc.)
  return {
    common: (await import(`@/messages/${validLocale}/common.json`)).default.common,
    navigation: (await import(`@/messages/${validLocale}/common.json`)).default.navigation,
    footer: (await import(`@/messages/${validLocale}/common.json`)).default.footer,
    trading: (await import(`@/messages/${validLocale}/trading.json`)).default,
    vehicles: (await import(`@/messages/${validLocale}/vehicles.json`)).default,
    amen: (await import(`@/messages/${validLocale}/amen.json`)).default,
  }
}

export default async function AmenLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Get locale from cookie or use default
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  // Load messages for the selected locale
  const messages = await getLocaleMessages(locale)

  return (
    <AuthSessionProvider>
      <NextIntlClientProvider messages={messages} locale={locale}>
        <GoogleAnalytics measurementId={ga4Id} />
        <AmenStructuredData />
        <div
          className={`${amenSans.variable} ${amenDisplay.variable} amen-site fcr-site min-h-screen bg-amen-bg text-amen-text-dark`}
        >
          <Header />
          {children}
          <Footer />
          <AmenWhatsAppButton />
        </div>
      </NextIntlClientProvider>
    </AuthSessionProvider>
  )
}

