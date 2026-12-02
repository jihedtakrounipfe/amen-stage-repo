import type { Metadata } from "next"
import { Playfair_Display } from "next/font/google"
import { NextIntlClientProvider } from 'next-intl'
import { cookies } from 'next/headers'
import { WhatsAppButton } from "@/components/trading/whatsapp-button"
import { Header } from "@/components/trading/header"
import { Footer } from "@/components/trading/footer"
import { GoogleAnalytics } from "@/components/analytics/google-analytics"
import { TradingStructuredData } from "@/components/trading/structured-data"
import "./globals.css"
import "../styles/hide-page-scrollbar.css"
import "../styles/catalog-paginator.css"
import { getCompanyName, replaceCompanyName } from "@/lib/brand"
import { getDisplayCurrencyFromCookies } from "@/lib/currency"
import type { Locale } from "@/i18n/config"
import { TradingLocaleSync } from "@/components/trading/trading-locale-sync"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"

const tradingSerif = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-trading-serif",
  adjustFontFallback: true,
})

// Force dynamic rendering to read cookies on each request
export const dynamic = 'force-dynamic'

const companyName = getCompanyName("trading")
const ga4Id = process.env.NEXT_PUBLIC_GA4_TRADING_ID || ""

export const metadata: Metadata = {
  title: {
    default: `${companyName} - Vente et export automobile`,
    template: `%s | ${companyName}`
  },
  description: replaceCompanyName(
    "Vente et export de véhicules neufs et d’occasion venus d’Asie, avec un prix adapté à votre destination.",
    companyName
  ),
  keywords: [
    "import automobile",
    "voiture luxe",
    "FCR Tunisie",
    "véhicule électrique",
    "véhicule hybride",
    "export automobile",
    "voiture famille Tunisie"
  ],
  authors: [{ name: companyName }],
  creator: companyName,
  publisher: companyName,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/trading/logo/icons/favicon-32x32.png?v=44", sizes: "32x32", type: "image/png" },
      { url: "/trading/logo/icons/favicon-96x96.png?v=44", sizes: "96x96", type: "image/png" },
    ],
    apple: [{ url: "/trading/logo/icons/apple-touch-icon.png?v=44", sizes: "180x180", type: "image/png" }],
    shortcut: ["/trading/logo/icons/favicon-32x32.png?v=44"],
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_TRADING_URL || 'https://www.tritonismotors.com'),
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: process.env.NEXT_PUBLIC_TRADING_URL || 'https://www.tritonismotors.com',
    siteName: companyName,
    title: `${companyName} - Vente et export automobile`,
    description: replaceCompanyName(
      "Vente et export de véhicules neufs et d’occasion venus d’Asie.",
      companyName
    ),
    images: [
      {
        url: '/trading/og-image.jpg',
        width: 1200,
        height: 630,
        alt: companyName,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${companyName} - Vente et export automobile`,
    description: replaceCompanyName(
      "Vente et export de véhicules neufs et d’occasion venus d’Asie.",
      companyName
    ),
    images: ['/trading/og-image.jpg'],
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
  
  return {
    common: (await import(`@/messages/${validLocale}/common.json`)).default.common,
    navigation: (await import(`@/messages/${validLocale}/common.json`)).default.navigation,
    trading: (await import(`@/messages/${validLocale}/trading.json`)).default,
    vehicles: (await import(`@/messages/${validLocale}/vehicles.json`)).default,
  }
}

export default async function TradingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Get locale from cookie or use default
  const cookieStore = await cookies()
  const locale = (cookieStore.get('NEXT_LOCALE')?.value || 'fr') as Locale
  const displayCurrency = getDisplayCurrencyFromCookies({ cookieStore, locale })
  const headerCurrency = displayCurrency === "TND" ? "EUR" : displayCurrency
  
  // Load messages for the selected locale
  const messages = await getLocaleMessages(locale)
  
  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <TradingLocaleSync locale={locale} />
      <GoogleAnalytics measurementId={ga4Id} />
      <TradingStructuredData />
      <div className={`${tradingSerif.variable} min-h-screen bg-trading-bg text-trading-text-dark transition-colors duration-300 trading-site`}>
        <Header initialLocale={locale} initialCurrency={headerCurrency} />
        {children}
        <Footer />
        <WhatsAppButton />
      </div>
    </NextIntlClientProvider>
  )
}

