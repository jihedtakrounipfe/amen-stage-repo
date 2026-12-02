import type { Metadata } from "next"
import { Cormorant_Garamond, Outfit } from "next/font/google"
import { NextIntlClientProvider } from "next-intl"
import { cookies, headers } from "next/headers"
import { CarsHeader } from "@/components/cars/header"
import { CarsFooter } from "@/components/cars/footer"
import { CarsWhatsAppButton } from "@/components/cars/whatsapp-button"
import { CarsStructuredData } from "@/components/cars/structured-data"
import { CarsSiteProvider } from "@/components/cars/site-context"
import { GoogleAnalytics } from "@/components/analytics/google-analytics"
import { AuthSessionProvider } from "@/components/auth-session-provider"
import { AMEN_CARS_NAME, CARS_SITE_URL } from "@/lib/amen-cars"
import { isCarsPublicHost } from "@/lib/cars-host"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import "../amen/globals.css"
import "../styles/hide-page-scrollbar.css"
import "../styles/catalog-paginator.css"
import "./market.css"

const carsSans = Outfit({
  subsets: ["latin"],
  variable: "--font-amen-sans",
  display: "swap",
})

const carsDisplay = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-amen-display",
  display: "swap",
})

export const dynamic = "force-dynamic"

const ga4Id = process.env.NEXT_PUBLIC_GA4_AMEN_ID || ""

export const metadata: Metadata = {
  title: {
    default: `${AMEN_CARS_NAME} — Occasion en Tunisie`,
    template: `%s | ${AMEN_CARS_NAME}`,
  },
  description:
    "Amen Cars, le showroom virtuel d’occasion d’Amen Global Assistance. Nos voitures, un contact direct, en Tunisie.",
  keywords: [
    "amen cars",
    "voiture occasion Tunisie",
    "occasion en ligne Tunisie",
    "Amen Global Assistance",
  ],
  icons: {
    icon: [
      { url: "/cars/logo/icons/favicon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/cars/logo/icons/favicon-48x48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/cars/logo/icons/favicon-96x96.png?v=2", sizes: "96x96", type: "image/png" },
      { url: "/cars/logo/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/cars/logo/icons/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" }],
    shortcut: ["/cars/logo/icons/favicon-48x48.png?v=2"],
  },
  metadataBase: new URL(CARS_SITE_URL),
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: CARS_SITE_URL,
    siteName: AMEN_CARS_NAME,
    title: `${AMEN_CARS_NAME} — Occasion en Tunisie`,
    description:
      "Nos voitures d’occasion, en showroom virtuel, accompagnées comme chez Amen Global Assistance.",
    images: [
      {
        url: "/cars/logo/icons/icon-512.png?v=2",
        width: 512,
        height: 512,
        alt: AMEN_CARS_NAME,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: `${AMEN_CARS_NAME} — Occasion en Tunisie`,
    description: "Voitures d’occasion en Tunisie — Amen Cars",
    images: ["/cars/logo/icons/icon-512.png?v=2"],
  },
  robots: isSearchIndexingEnabled()
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
}

async function getLocaleMessages(locale: string) {
  const validLocale = ["fr", "en", "ar"].includes(locale) ? locale : "fr"
  return {
    cars: (await import(`@/messages/${validLocale}/cars.json`)).default,
  }
}

export default async function CarsLayout({ children }: { children: React.ReactNode }) {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const messages = await getLocaleMessages(locale)
  const onCarsHost = isCarsPublicHost((await headers()).get("host"))

  return (
    <AuthSessionProvider>
      <NextIntlClientProvider messages={messages} locale={locale}>
        <GoogleAnalytics measurementId={ga4Id} />
        <CarsStructuredData />
        <CarsSiteProvider onCarsHost={onCarsHost}>
          <div
            className={`${carsSans.variable} ${carsDisplay.variable} amen-site cars-market min-h-screen bg-amen-bg text-amen-text-dark`}
          >
            <CarsHeader />
            {children}
            <CarsFooter />
            <CarsWhatsAppButton />
          </div>
        </CarsSiteProvider>
      </NextIntlClientProvider>
    </AuthSessionProvider>
  )
}
