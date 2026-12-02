import type { Metadata } from "next"
import { Cormorant_Garamond, Figtree } from "next/font/google"
import { NextIntlClientProvider } from "next-intl"
import { cookies } from "next/headers"
import { getTritonisPortalSiteUrl } from "@/lib/tritonis-portal-host"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import {
  SITE_ICON_CACHE,
  TRITONIS_PORTAL_ICONS_BASE,
  siteIconUrl,
  standardSiteIcons,
} from "@/lib/site-icons"
import "../styles/hide-page-scrollbar.css"
import "./portal.css"

export const dynamic = "force-dynamic"

const portalIcons = standardSiteIcons(TRITONIS_PORTAL_ICONS_BASE, SITE_ICON_CACHE.tritonisPortal, true)

const portalSerif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tritonis-serif",
  display: "swap",
})

const portalSans = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tritonis-sans",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "Tritonis Global Trading — Votre partenaire en commerce international",
    template: "%s | Tritonis Global Trading",
  },
  description:
    "Tritonis vous accompagne depuis le Canada pour acheter des véhicules ou des produits à l’international, avec un suivi clair jusqu’à la livraison.",
  keywords: [
    "Tritonis Global Trading",
    "commerce international",
    "Tritonis Motors",
    "Tritonis Shop",
    "tritonis.ca",
    "www.tritonismotors.com",
    "shop.tritonis.ca",
    "export automobile",
    "boutique internationale",
  ],
  metadataBase: new URL(getTritonisPortalSiteUrl()),
  icons: portalIcons,
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: getTritonisPortalSiteUrl(),
    siteName: "Tritonis Global Trading",
    title: "Tritonis Global Trading — Votre partenaire en commerce international",
    description:
      "Achetez des véhicules sur Tritonis Motors ou des produits sur Tritonis Shop. Nous organisons le suivi depuis le Canada jusqu’à la livraison.",
    images: [
      {
        url: siteIconUrl(TRITONIS_PORTAL_ICONS_BASE, "icon-512.png", SITE_ICON_CACHE.tritonisPortal),
        width: 512,
        height: 512,
        alt: "Tritonis Global Trading",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Tritonis Global Trading — Commerce international",
    description:
      "Votre partenaire depuis le Canada pour les véhicules et les produits à l’international.",
    images: [siteIconUrl(TRITONIS_PORTAL_ICONS_BASE, "icon-512.png", SITE_ICON_CACHE.tritonisPortal)],
  },
  robots: isSearchIndexingEnabled()
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
}

async function getPortalLocaleMessages(locale: string) {
  const validLocale = ["fr", "en", "ar"].includes(locale) ? locale : "fr"
  return {
    tritonisPortal: (await import(`@/messages/${validLocale}/tritonis-portal.json`)).default,
  }
}

export default async function TritonisPortalLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const messages = await getPortalLocaleMessages(locale)

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div
        className={`${portalSerif.variable} ${portalSans.variable} font-[family-name:var(--font-tritonis-sans)]`}
      >
        {children}
      </div>
    </NextIntlClientProvider>
  )
}
