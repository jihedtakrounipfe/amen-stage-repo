import type { ShopAnnouncementRecord } from "@/lib/amen-shop-announce"
import { sanitizeAnnounceHtml } from "@/lib/amen-shop-announce"
import type { ShopText } from "@/lib/amen-shop-catalog"
import type { TritonisShopPromoSlide } from "@/components/tritonis-shop/promo-deals"
import {
  formatTritonisShopProductName,
  tritonisShopProductImageUrl,
  type TritonisShopProductRow,
} from "@/lib/tritonis-shop-catalog"

export const TRITONIS_PROMO_TONES = ["lavender", "peach", "mint", "sand", "sky"] as const
export type TritonisPromoTone = (typeof TRITONIS_PROMO_TONES)[number]

/** Couleurs nommées historiques → hex (rétrocompat). */
export const TRITONIS_PROMO_TONE_COLORS: Record<TritonisPromoTone, string> = {
  lavender: "#d4c2ee",
  peach: "#f3c4a4",
  mint: "#c4e3d4",
  sand: "#ead7b0",
  sky: "#b9d6ee",
}

export function isPromoTone(value: string): value is TritonisPromoTone {
  return (TRITONIS_PROMO_TONES as readonly string[]).includes(value)
}

/** Accepte #RRGGBB / #RGB / nom historique ; défaut lavender. */
export function normalizePromoBannerColor(value: string | null | undefined): string {
  const raw = String(value || "").trim()
  if (!raw) return TRITONIS_PROMO_TONE_COLORS.lavender
  if (isPromoTone(raw)) return TRITONIS_PROMO_TONE_COLORS[raw]
  const hex = raw.startsWith("#") ? raw : `#${raw}`
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    const [, r, g, b] = hex
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  return TRITONIS_PROMO_TONE_COLORS.lavender
}

function stripHtml(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function rawFr(value: unknown): string {
  if (typeof value === "string") return value
  if (value && typeof value === "object" && "fr" in (value as object)) {
    return String((value as { fr?: string }).fr || "")
  }
  return ""
}

function asText(value: unknown, fallback = ""): ShopText {
  const plain = stripHtml(rawFr(value)) || fallback
  return { fr: plain, en: plain, ar: plain }
}

/** Ancienne pub Amen (shop-ad / tuile) — à ignorer pour le bandeau Tritonis. */
export function announcementLooksLikeAmenHtml(row: ShopAnnouncementRecord) {
  const line = rawFr(row.line)
  return row.slot === "tile" || /shop-ad/.test(line)
}

export function shopText(fr: string, en?: string, ar?: string): ShopText {
  const french = fr.trim()
  return {
    fr: french,
    en: (en || french).trim(),
    ar: (ar || french).trim(),
  }
}

export function composePromoCopyHtml(title: string, deal: string) {
  const t = title.trim() || "Offre"
  const d = deal.trim()
  return `<h2 class="ts-promo-title">${t}</h2>${d ? `\n<p class="ts-promo-deal">${d}</p>` : ""}`
}

export function promoCopyHtmlFromAnnouncement(row: ShopAnnouncementRecord) {
  const line = rawFr(row.line).trim()
  if (line && /<[a-z][\s\S]*>/i.test(line) && !/shop-ad/.test(line)) {
    return sanitizeAnnounceHtml(line)
  }
  const title = asText(row.title).fr
  const deal = line && !/<[a-z]/i.test(line) ? line : ""
  return composePromoCopyHtml(title, deal)
}

export function productIdsFromAnnouncement(row: ShopAnnouncementRecord): string[] {
  const raw = row.kicker
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as { productIds?: unknown; fr?: string }
    if (Array.isArray(obj.productIds)) {
      return obj.productIds.map(String).map((id) => id.trim()).filter(Boolean).slice(0, 4)
    }
    if (typeof obj.fr === "string" && obj.fr.includes(",")) {
      return obj.fr.split(",").map((id) => id.trim()).filter(Boolean).slice(0, 4)
    }
  }
  if (row.productId) return [row.productId]
  return []
}

export function kickerWithProductIds(productIds: string[]): ShopText & { productIds: string[] } {
  const ids = productIds.map((id) => id.trim()).filter(Boolean).slice(0, 4)
  return {
    fr: ids.join(","),
    en: ids.join(","),
    ar: ids.join(","),
    productIds: ids,
  }
}

export function announcementToPromoSlide(
  row: ShopAnnouncementRecord,
  products: TritonisShopProductRow[],
  locale = "fr",
): TritonisShopPromoSlide | null {
  if (!row.isActive) return null
  if (announcementLooksLikeAmenHtml(row)) return null

  const html = promoCopyHtmlFromAnnouncement(row)
  const title = asText(row.title).fr.trim() || stripHtml(html) || "Offre"
  if (!stripHtml(html) && !title) return null

  const ids = productIdsFromAnnouncement(row)
  const byId = new Map(products.map((product) => [product.id, product]))
  const visuals = ids
    .map((id) => byId.get(id))
    .filter((product): product is TritonisShopProductRow => Boolean(product))
    .map((product) => ({
      id: product.id,
      name: formatTritonisShopProductName(product, locale),
      image: tritonisShopProductImageUrl(product) || "",
    }))

  if (visuals.length < 2) {
    for (const product of products) {
      if (visuals.some((item) => item.id === product.id)) continue
      visuals.push({
        id: product.id,
        name: formatTritonisShopProductName(product, locale),
        image: tritonisShopProductImageUrl(product) || "",
      })
      if (visuals.length >= 4) break
    }
  }

  const color = normalizePromoBannerColor(row.tone)

  return {
    id: row.id,
    tone: row.tone || color,
    color,
    title,
    deal: "",
    html,
    href: row.href || "/tritonis-shop/produits",
    products: visuals.slice(0, 4),
  }
}

export function announcementsToPromoSlides(
  rows: ShopAnnouncementRecord[],
  products: TritonisShopProductRow[],
  locale = "fr",
): TritonisShopPromoSlide[] {
  return [...rows]
    .filter((row) => row.isActive && row.slot === "slide" && !announcementLooksLikeAmenHtml(row))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((row) => announcementToPromoSlide(row, products, locale))
    .filter((slide): slide is TritonisShopPromoSlide => Boolean(slide))
}

function asFr(value: unknown) {
  if (!value) return ""
  if (typeof value === "string") return value
  if (typeof value === "object" && value !== null && "fr" in value) {
    return String((value as { fr?: string }).fr || "")
  }
  return ""
}

export type TritonisAnnounceFormValues = {
  id?: string
  tone?: string
  href?: string
  productIds?: string[]
  title?: string
  html?: string
  sortOrder?: number
  isActive?: boolean
}

export function tritonisAnnouncementToFormValues(row: ShopAnnouncementRecord): TritonisAnnounceFormValues {
  return {
    id: row.id,
    tone: row.tone,
    href: row.href,
    productIds: productIdsFromAnnouncement(row),
    title: asFr(row.title),
    html: promoCopyHtmlFromAnnouncement(row),
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  }
}
