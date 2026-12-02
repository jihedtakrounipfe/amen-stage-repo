import type { Metadata } from "next"
import { Outfit } from "next/font/google"
import { NextIntlClientProvider } from "next-intl"
import { cookies, headers } from "next/headers"
import { GrosHeader } from "@/components/gros/header"
import { GrosFooter } from "@/components/gros/footer"
import { GrosSiteProvider } from "@/components/gros/site-context"
import { ShopCartProvider } from "@/components/gros/cart-context"
import { ShopStructuredData } from "@/components/gros/structured-data"
import { ShopWhatsAppButton } from "@/components/gros/whatsapp-button"
import { AuthSessionProvider } from "@/components/auth-session-provider"
import { AMEN_SHOP_NAME, GROS_SITE_URL } from "@/lib/amen-gros"
import { isGrosPublicHost } from "@/lib/gros-host"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { pickShopText } from "@/lib/amen-shop-catalog"
import { footerCatalogCategories } from "@/lib/shop-category-tree"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import { getAmenShopCustomerSession } from "@/lib/amen-shop-customer"
import { countUnreadAmenShopNotifications } from "@/app/actions/amen-shop-customer"
import "../amen/globals.css"
import "../styles/hide-page-scrollbar.css"
import "../styles/catalog-paginator.css"
import "./market.css"

const shopSans = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-shop-sans",
  display: "swap",
})

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: {
    default: `${AMEN_SHOP_NAME} — Le monde entier, en détail ou en gros`,
    template: `%s | ${AMEN_SHOP_NAME}`,
  },
  description:
    "Électronique, maison, agricole et plus — produits sourcés dans le monde entier, en détail et en gros.",
  keywords: [
    "vente en gros Tunisie",
    "politique qualité",
    "sourcing international",
    "import en gros",
    "achat professionnel",
    "Amen Shop",
  ],
  icons: {
    icon: [
      { url: "/shop/logo/icons/favicon-32x32.png?v=7", sizes: "32x32", type: "image/png" },
      { url: "/shop/logo/icons/favicon-48x48.png?v=7", sizes: "48x48", type: "image/png" },
      { url: "/shop/logo/icons/favicon-96x96.png?v=7", sizes: "96x96", type: "image/png" },
      { url: "/shop/logo/icons/icon-192.png?v=7", sizes: "192x192", type: "image/png" },
      { url: "/shop/logo/icons/icon-512.png?v=7", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/shop/logo/icons/apple-touch-icon.png?v=7", sizes: "180x180", type: "image/png" }],
    shortcut: ["/shop/logo/icons/favicon-48x48.png?v=7"],
  },
  metadataBase: new URL(GROS_SITE_URL),
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: GROS_SITE_URL,
    siteName: AMEN_SHOP_NAME,
    title: `${AMEN_SHOP_NAME} — Vente en gros & sourcing`,
    description:
      "Produits en gros : quantité minimum et prix unitaire sur chaque fiche, pour les professionnels.",
    images: [{ url: "/shop/logo/og.png", width: 1200, height: 630, alt: AMEN_SHOP_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${AMEN_SHOP_NAME} — Vente en gros & sourcing`,
    description:
      "Produits en gros : quantité minimum et prix unitaire sur chaque fiche, pour les professionnels.",
    images: ["/shop/logo/og.png"],
  },
  robots: isSearchIndexingEnabled()
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
}

async function getMessages(locale: string) {
  const valid = ["fr", "en", "ar"].includes(locale) ? locale : "fr"
  return {
    gros: (await import(`@/messages/${valid}/gros.json`)).default,
  }
}

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const messages = await getMessages(locale)
  const onShopHost = isGrosPublicHost((await headers()).get("host"))
  const catalog = await getShopCatalog()
  const footerCategories = footerCatalogCategories(catalog.categories, 6).map((category) => ({
    slug: category.slug,
    label: pickShopText(category.name, locale),
  }))
  const customerSession = await getAmenShopCustomerSession()
  const unreadNotifications = customerSession
    ? await countUnreadAmenShopNotifications()
    : 0

  return (
    <AuthSessionProvider>
      <NextIntlClientProvider messages={messages} locale={locale}>
        <ShopStructuredData />
        <GrosSiteProvider onGrosHost={onShopHost}>
          <ShopCartProvider>
            <div className={`${shopSans.variable} shop-site flex min-h-screen flex-col`}>
              <GrosHeader
                customerName={customerSession?.name ?? null}
                unreadNotifications={unreadNotifications}
              />
              <div className="flex-1">{children}</div>
              <GrosFooter categories={footerCategories} />
              <ShopWhatsAppButton />
            </div>
          </ShopCartProvider>
        </GrosSiteProvider>
      </NextIntlClientProvider>
    </AuthSessionProvider>
  )
}
