import type { Metadata } from "next"
import { Playfair_Display, Outfit } from "next/font/google"
import { NextIntlClientProvider } from "next-intl"
import { cookies, headers } from "next/headers"
import { TritonisShopHeader } from "@/components/tritonis-shop/header"
import { TritonisShopFooter } from "@/components/tritonis-shop/footer"
import { WhatsAppButton } from "@/components/trading/whatsapp-button"
import { GoogleAnalytics } from "@/components/analytics/google-analytics"
import { TradingLocaleSync } from "@/components/trading/trading-locale-sync"
import { isTritonisShopPublicHost } from "@/lib/tritonis-shop-host"
import { TRITONIS_SHOP_NAME, getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { getShopCart } from "@/app/actions/tritonis-shop-store"
import { getCustomerSession } from "@/lib/tritonis-shop-customer"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import { TritonisShopStructuredData } from "@/components/tritonis-shop/structured-data"
import {
  SITE_ICON_CACHE,
  TRITONIS_SHOP_ICONS_BASE,
  standardSiteIcons,
} from "@/lib/site-icons"
import "../styles/hide-page-scrollbar.css"
import "./market.css"

const shopSerif = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-tritonis-shop-serif",
})

const tsSans = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ts-sans",
  display: "swap",
})

export const dynamic = "force-dynamic"

const siteUrl = getTritonisShopSiteUrl()
const shopIcons = standardSiteIcons(TRITONIS_SHOP_ICONS_BASE, SITE_ICON_CACHE.tritonisShop, true)

export const metadata: Metadata = {
  title: {
    default: `${TRITONIS_SHOP_NAME} — Boutique en ligne`,
    template: `%s | ${TRITONIS_SHOP_NAME}`,
  },
  description:
    "Tritonis Shop — boutique en ligne. Électronique, maison et lifestyle, commande et suivi de colis.",
  icons: shopIcons,
  metadataBase: new URL(siteUrl),
  openGraph: {
    type: "website",
    locale: "fr_CA",
    url: siteUrl,
    siteName: TRITONIS_SHOP_NAME,
    title: `${TRITONIS_SHOP_NAME} — Boutique en ligne`,
    description:
      "Électronique, maison et lifestyle — commande et suivi de colis au Canada.",
    images: [
      {
        url: "/tritonis-shop/logo/og.png?v=6",
        width: 1200,
        height: 630,
        alt: TRITONIS_SHOP_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TRITONIS_SHOP_NAME} — Boutique en ligne`,
    description: "Électronique, maison et lifestyle — commande et suivi de colis.",
    images: ["/tritonis-shop/logo/og.png?v=6"],
  },
  robots: isSearchIndexingEnabled()
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
}

async function getMessages(locale: string) {
  const valid = ["fr", "en", "ar"].includes(locale) ? locale : "fr"
  try {
    return {
      tritonisShop: (await import(`@/messages/${valid}/tritonis-shop.json`)).default,
    }
  } catch {
    return {
      tritonisShop: (await import("@/messages/fr/tritonis-shop.json")).default,
    }
  }
}

export default async function TritonisShopLayout({ children }: { children: React.ReactNode }) {
  const locale = ((await cookies()).get("NEXT_LOCALE")?.value || "fr") as "fr" | "en" | "ar"
  const messages = await getMessages(locale)
  const onShopHost = isTritonisShopPublicHost((await headers()).get("host"))
  const homeHref = onShopHost ? "/" : "/tritonis-shop"
  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")
  const categoriesHref = await tritonisShopPath("/tritonis-shop/categories")
  const aboutHref = await tritonisShopPath("/tritonis-shop/about")
  const contactHref = await tritonisShopPath("/tritonis-shop/contact")
  const reportHref = await tritonisShopPath("/tritonis-shop/signaler")
  const cartHref = await tritonisShopPath("/tritonis-shop/panier")
  const accountHref = await tritonisShopPath("/tritonis-shop/compte")
  const trackHref = await tritonisShopPath("/tritonis-shop/suivi")
  const t = messages.tritonisShop?.nav || {}
  const [cart, session] = await Promise.all([getShopCart().catch(() => ({ count: 0 })), getCustomerSession()])

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <TradingLocaleSync locale={locale} />
      <GoogleAnalytics measurementId={process.env.NEXT_PUBLIC_GA4_TRADING_ID || ""} />
      <TritonisShopStructuredData />
      <div className={`${shopSerif.variable} ${tsSans.variable} tritonis-shop flex min-h-screen flex-col overflow-x-hidden`}>
        <TritonisShopHeader
          initialLocale={locale}
          homeHref={homeHref}
          catalogHref={catalogHref}
          categoriesHref={categoriesHref}
          aboutHref={aboutHref}
          contactHref={contactHref}
          cartHref={cartHref}
          accountHref={accountHref}
          trackHref={trackHref}
          cartCount={cart.count}
          customerName={session?.name || null}
          labels={{
            home: t.home || "Accueil",
            categories: t.categories || "Catégories",
            catalog: t.catalog || "Boutique",
            about: t.about || "À propos",
            contact: t.contact || "Contact",
            trading: t.trading || "Tritonis Trading",
            orderCta: "Panier",
          }}
        />
        <div className="flex-1">{children}</div>
        <TritonisShopFooter
          homeHref={homeHref}
          catalogHref={catalogHref}
          categoriesHref={categoriesHref}
          aboutHref={aboutHref}
          contactHref={contactHref}
          reportHref={reportHref}
          cartHref={cartHref}
          accountHref={accountHref}
          trackHref={trackHref}
        />
        <WhatsAppButton />
      </div>
    </NextIntlClientProvider>
  )
}
