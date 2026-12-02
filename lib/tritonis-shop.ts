import { getLocalizedText } from "@/lib/i18n"
import type { Prisma } from "@prisma/client"
import {
  getTritonisShopDomain,
  getTritonisShopLocalDomain,
} from "@/lib/tritonis-shop-host"

export const TRITONIS_SHOP_NAME = "Tritonis Shop"

export const TRITONIS_SHOP_TAGLINE = "Boutique en ligne"

export function getTritonisShopSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_TRITONIS_SHOP_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  const domain = getTritonisShopDomain()
  if (domain.includes("localhost") || domain.endsWith(".local")) {
    return `http://${domain}:3000`
  }
  return `https://${domain}`
}

/** URL locale explicite (shop.tritonis.localhost). */
export function getTritonisShopLocalSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_TRITONIS_SHOP_LOCAL_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  return `http://${getTritonisShopLocalDomain()}:3000`
}

export function categoryLabel(name: unknown) {
  return getLocalizedText(name as Prisma.JsonValue, "fr") || "—"
}