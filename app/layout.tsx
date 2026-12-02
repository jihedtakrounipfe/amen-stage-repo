import type { Metadata } from "next"
import { Inter } from "next/font/google"
import { headers } from "next/headers"
import "./globals.css"
import { Providers } from "./providers"
import { NextIntlClientProvider } from 'next-intl'
import { routing } from '@/i18n/routing'
import { isSearchIndexingEnabled } from '@/lib/search-indexing'
import { isFcrPublicHost, isAmenGroupRootHost } from '@/lib/amen-host'
import { isCarsPublicHost } from '@/lib/cars-host'
import { isGrosPublicHost } from '@/lib/gros-host'
import { isTritonisShopPublicHost } from '@/lib/tritonis-shop-host'
import {
  AMEN_ICONS_BASE,
  CARS_ICONS_BASE,
  GROUP_ICONS_BASE,
  SHOP_ICONS_BASE,
  SITE_ICON_CACHE,
  TRADING_ICONS_BASE,
  TRITONIS_SHOP_ICONS_BASE,
  standardSiteIcons,
} from '@/lib/site-icons'

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers()
  const host = headerList.get("host") || ""
  const pathname = headerList.get("x-pathname") || headerList.get("next-url") || ""
  const isCars = isCarsPublicHost(host)
  const isGros = isGrosPublicHost(host)
  const isFcr = isFcrPublicHost(host)
  const isGroup = isAmenGroupRootHost(host)
  const isTritonisShop =
    isTritonisShopPublicHost(host) || pathname.includes("/tritonis-shop")

  const iconsBase = isTritonisShop
    ? TRITONIS_SHOP_ICONS_BASE
    : isCars
    ? CARS_ICONS_BASE
    : isGros
      ? SHOP_ICONS_BASE
      : isGroup
        ? GROUP_ICONS_BASE
        : isFcr
          ? AMEN_ICONS_BASE
          : TRADING_ICONS_BASE
  const cacheBust = isTritonisShop
    ? SITE_ICON_CACHE.tritonisShop
    : isCars
    ? SITE_ICON_CACHE.cars
    : isGros
      ? SITE_ICON_CACHE.shop
      : isGroup
        ? SITE_ICON_CACHE.group
        : isFcr
          ? SITE_ICON_CACHE.amen
          : SITE_ICON_CACHE.trading
  const fullIconSet = isTritonisShop || isGros || isFcr || isGroup || isCars

  const siteIcons = fullIconSet
    ? standardSiteIcons(iconsBase, cacheBust, isGros || isGroup)
    : {
        icon: [
          {
            url: `${iconsBase}/favicon-32x32.png?${cacheBust}`,
            sizes: "32x32",
            type: "image/png",
          },
          {
            url: `${iconsBase}/favicon-96x96.png?${cacheBust}`,
            sizes: "96x96",
            type: "image/png",
          },
        ],
        apple: [
          {
            url: `${iconsBase}/apple-touch-icon.png?${cacheBust}`,
            sizes: "180x180",
            type: "image/png",
          },
        ],
        shortcut: [`${iconsBase}/favicon-32x32.png?${cacheBust}`],
      }

  return {
    title: isCars
      ? "Amen Cars"
      : isGros
        ? "Amen Shop"
        : isGroup
          ? "Amen Global"
          : isFcr
          ? "Amen Global Assistance"
          : "Tritonis Motors",
    description: isCars
      ? "Voitures d’occasion en Tunisie — Amen Cars"
      : isGros
      ? "Vente en gros & sourcing — Amen Shop"
      : isGroup
      ? "Portail du groupe Amen — FCR, Shop et Cars"
      : isFcr
      ? "Cabinet de conseil automobile — Amen Global Assistance"
      : "Vente et export automobile — Tritonis Motors",
    icons: siteIcons,
    robots: isSearchIndexingEnabled()
      ? { index: true, follow: true }
      : {
          index: false,
          follow: false,
          noarchive: true,
          nosnippet: true,
          noimageindex: true,
        },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // For routes not under [locale], use default locale.
  // Messages are provided by section layouts (trading / amen / [locale])
  // to avoid shipping unused i18n JSON on the public homepage.
  const locale = routing.defaultLocale

  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <body className={`${inter.variable} ${inter.className}`}>
        <Providers>
          <NextIntlClientProvider messages={{}} locale={locale}>
            {children}
          </NextIntlClientProvider>
        </Providers>
      </body>
    </html>
  )
}
