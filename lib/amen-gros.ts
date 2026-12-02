import { getGrosDomain } from "@/lib/gros-host"
import { getFcrSiteUrl } from "@/lib/amen-host"

export const AMEN_GROS_NAME = "Amen Shop"
export const AMEN_SHOP_NAME = "Amen Shop"

export const GROS_DOMAIN = getGrosDomain()

export const GROS_SITE_URL =
  process.env.NEXT_PUBLIC_SHOP_URL ||
  process.env.NEXT_PUBLIC_GROS_URL ||
  `https://${GROS_DOMAIN}`

/** URL publique du shop (sous-domaine local en dev). */
export function getShopSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_SHOP_URL || process.env.NEXT_PUBLIC_GROS_URL
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  if (process.env.NODE_ENV !== "production") {
    return "http://shop.localhost:3000"
  }
  return `https://${GROS_DOMAIN}`
}

/** Site Amen Global Assistance / FCR — jamais sous le domaine Shop. */
export function getAmenAssistanceHomeUrl() {
  return getFcrSiteUrl()
}

export { isGrosPublicHost, toGrosPublicPath } from "@/lib/gros-host"

export function formatGrosPrice(amount: number, locale: string) {
  if (!Number.isFinite(amount) || amount <= 0) return null
  return new Intl.NumberFormat(locale.startsWith("ar") ? "fr-TN" : locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}
