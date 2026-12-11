import type { ShopCategory, ShopProduct, ShopText } from "@/lib/amen-shop-catalog"
import { expandCategorySlugs, rootCategories } from "@/lib/shop-category-tree"
import { sanitizeAnnounceMarkup } from "@/lib/article-html"

export type ShopAnnounceSlot = "slide" | "tile"

export const SHOP_ANNOUNCE_SLIDE_TONES = ["tws", "tv", "retail", "sourcing", "qualite"] as const
export const SHOP_ANNOUNCE_TILE_TONES = ["promo", "rdv", "nouveau", "demande"] as const

export type ShopShowcaseProduct = {
  name: ShopText
  image: string
}

export type ShopShowcaseCopy = {
  id: string
  tone?: string
  href: string
  kicker: ShopText
  title: ShopText
  line: ShopText
  cta: ShopText
  html?: ShopText
  products: ShopShowcaseProduct[]
}

export type ShopAnnouncementRecord = {
  id: string
  slot: string
  tone: string
  href: string
  productId: string | null
  imageUrl: string | null
  kicker: unknown
  title: unknown
  line: unknown
  cta: unknown
  sortOrder: number
  isActive: boolean
}

export function sanitizeAnnounceHtml(input: string) {
  const rough = String(input || "")
    .replace(/<\/?(script|style|iframe|object|embed|link|meta|form)[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
    .trim()
  return sanitizeAnnounceMarkup(rough)
}

export function announceHtmlPlain(input: string) {
  return sanitizeAnnounceHtml(input)
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function asText(value: unknown, fallback = ""): ShopText {
  if (typeof value === "string") return { fr: value, en: value, ar: value }
  if (value && typeof value === "object") {
    const row = value as Record<string, string>
    const fr = row.fr || fallback
    return { fr, en: row.en || fr, ar: row.ar || fr }
  }
  return { fr: fallback, en: fallback, ar: fallback }
}

export function isFullAdHtml(html: string) {
  const value = html || ""
  return /shop-ad/.test(value) || /<img\s/i.test(value)
}

export function extractAdTitle(html: string) {
  const match = (html || "").match(/shop-ad__title[^>]*>([\s\S]*?)<\/div>/i)
  const plain = announceHtmlPlain(match?.[1] || html || "")
  return plain.slice(0, 120)
}

function extractAdPart(html: string, className: string) {
  const match = (html || "").match(new RegExp(`${className}[^>]*>([\\s\\S]*?)<\\/div>`, "i"))
  return (match?.[1] || "").trim()
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
}

export function composeAdHtml({
  slot,
  kicker,
  title,
  line,
  cta,
  imageUrl,
}: {
  slot?: string
  kicker?: string
  title?: string
  line?: string
  cta?: string
  imageUrl?: string | null
}) {
  if (isFullAdHtml(line || "")) return line || ""
  const media = imageUrl
    ? `<div class="shop-ad__media"><img src="${escapeAttr(imageUrl)}" alt="" /></div>`
    : ""
  return `<div class="shop-ad shop-ad--${slot === "tile" ? "tile" : "slide"}">
  <div class="shop-ad__copy">
    ${kicker ? `<div class="shop-ad__kicker">${kicker}</div>` : ""}
    ${title ? `<div class="shop-ad__title">${title}</div>` : ""}
    ${line ? `<div class="shop-ad__text">${line}</div>` : ""}
    ${cta ? `<div class="shop-ad__cta">${cta}</div>` : ""}
  </div>
  ${media}
</div>`
}

export function composeAnnouncementHtml(
  row: {
    slot?: string
    kicker: unknown
    title: unknown
    line: unknown
    cta: unknown
    imageUrl?: string | null
  },
  locale: "fr" | "en" | "ar" = "fr",
) {
  const kicker = asText(row.kicker)
  const title = asText(row.title)
  const line = asText(row.line)
  const cta = asText(row.cta, "Voir")
  const raw = line[locale] || line.fr
  if (isFullAdHtml(raw)) return raw
  return composeAdHtml({
    slot: row.slot,
    kicker: kicker[locale] || kicker.fr,
    title: title[locale] || title.fr,
    line: raw,
    cta: cta[locale] || cta.fr,
    imageUrl: row.imageUrl,
  })
}

export function adHtmlFromCopy(item: ShopShowcaseCopy, locale: "fr" | "en" | "ar") {
  const stored = item.html?.[locale] || item.html?.fr
  if (stored) return stored
  const slot = item.id === "rdv" || item.id === "promo" || item.tone === "promo" || item.tone === "rdv" ? "tile" : "slide"
  const pick = (text: ShopText) =>
    locale === "ar" ? text.ar : locale === "en" ? text.en || text.fr : text.fr
  return composeAdHtml({
    slot,
    kicker: pick(item.kicker),
    title: pick(item.title),
    line: pick(item.line),
    cta: pick(item.cta),
    imageUrl: item.products[0]?.image,
  })
}

export function copyToAdHtml(item: {
  slot: ShopAnnounceSlot
  kicker: ShopText
  title: ShopText
  line: ShopText
  cta: ShopText
  imageUrl?: string | null
}): ShopText {
  return {
    fr: composeAdHtml({
      slot: item.slot,
      kicker: item.kicker.fr,
      title: item.title.fr,
      line: item.line.fr,
      cta: item.cta.fr,
      imageUrl: item.imageUrl,
    }),
    en: composeAdHtml({
      slot: item.slot,
      kicker: item.kicker.en || item.kicker.fr,
      title: item.title.en || item.title.fr,
      line: item.line.en || item.line.fr,
      cta: item.cta.en || item.cta.fr,
      imageUrl: item.imageUrl,
    }),
    ar: composeAdHtml({
      slot: item.slot,
      kicker: item.kicker.ar || item.kicker.fr,
      title: item.title.ar || item.title.fr,
      line: item.line.ar || item.line.fr,
      cta: item.cta.ar || item.cta.fr,
      imageUrl: item.imageUrl,
    }),
  }
}

export function persistAdHtml(html: string, slot: string, imageUrl?: string | null, replaceImage = false) {
  const clean = sanitizeAnnounceHtml(html)
  if (!clean) return ""
  const slotted = clean.replace(/shop-ad--(?:slide|tile)/g, `shop-ad--${slot === "tile" ? "tile" : "slide"}`)
  if (isFullAdHtml(slotted)) return ensureImageInAdHtml(slotted, imageUrl, replaceImage)
  return composeAdHtml({
    slot,
    line: slotted,
    imageUrl,
  })
}

export function textsFromAdHtml(html: ShopText) {
  const titleFr = extractAdTitle(html.fr) || "Annonce"
  return {
    kicker: {
      fr: announceHtmlPlain(extractAdPart(html.fr, "shop-ad__kicker")),
      en: announceHtmlPlain(extractAdPart(html.en, "shop-ad__kicker")),
      ar: announceHtmlPlain(extractAdPart(html.ar, "shop-ad__kicker")),
    },
    title: {
      fr: titleFr,
      en: extractAdTitle(html.en) || titleFr,
      ar: extractAdTitle(html.ar) || titleFr,
    },
    cta: {
      fr: announceHtmlPlain(extractAdPart(html.fr, "shop-ad__cta")) || "Voir",
      en: announceHtmlPlain(extractAdPart(html.en, "shop-ad__cta")) || "View",
      ar: announceHtmlPlain(extractAdPart(html.ar, "shop-ad__cta")) || "عرض",
    },
  }
}

export function ensureImageInAdHtml(html: string, imageUrl?: string | null, replace = false) {
  const url = imageUrl?.trim()
  if (!html) return html
  if (!url || html.includes(url)) return html
  if (!replace && /<img\s/i.test(html)) return html
  const media = `<div class="shop-ad__media"><img src="${escapeAttr(url)}" alt="" /></div>`
  if (html.includes("shop-ad__media")) {
    return html.replace(/<div class="shop-ad__media">[\s\S]*?<\/div>/, media)
  }
  if (html.includes("shop-ad")) {
    return html.replace(/<\/div>\s*$/, `${media}</div>`)
  }
  return `${html}${media}`
}

const RDV_TILE: ShopShowcaseCopy = {
  id: "rdv",
  href: "/gros/contact",
  kicker: { fr: "Samedi", en: "Saturday", ar: "السبت" },
  title: { fr: "Retrait 9h–13h", en: "Pickup 9am–1pm", ar: "استلام 9–13" },
  line: { fr: "Sur rendez-vous uniquement.", en: "By appointment only.", ar: "بموعد مسبق فقط." },
  cta: { fr: "Prévenir", en: "Let us know", ar: "إعلامنا" },
  html: { fr: "", en: "", ar: "" },
  products: [],
}

function productLabel(product: ShopProduct): ShopText {
  return product.name
}

function productLine(product: ShopProduct, fallback: ShopText): ShopText {
  const fr = product.spec.fr.trim()
  const en = product.spec.en.trim()
  const ar = product.spec.ar.trim()
  return {
    fr: fr || fallback.fr,
    en: en || fallback.en || fr || fallback.fr,
    ar: ar || fallback.ar,
  }
}

/** Un produit par catégorie, puis le reste du catalogue — jamais une liste figée. */
export function pickShowcaseProducts(categories: ShopCategory[], products: ShopProduct[]) {
  const seen = new Set<string>()
  const picked: ShopProduct[] = []

  const push = (product?: ShopProduct) => {
    if (!product?.image || seen.has(product.id)) return
    seen.add(product.id)
    picked.push(product)
  }

  for (const category of rootCategories(categories)) {
    const slugs = expandCategorySlugs(categories, category.slug)
    push(products.find((product) => slugs.includes(product.categorySlug) && product.image))
  }

  const newest = [...products].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
  for (const product of newest) push(product)

  return picked
}

export function buildShopHomeShowcase({
  products,
  productHref,
  contactHref,
}: {
  products: ShopProduct[]
  productHref: (id: string) => string
  contactHref: string
}): { slides: ShopShowcaseCopy[]; tiles: ShopShowcaseCopy[] } {
  const slideTemplates = [
    {
      tone: "tws",
      kicker: { fr: "Arrivage", en: "Just in", ar: "وصول" },
      line: {
        fr: "Pièce ou carton. On prépare dès aujourd’hui.",
        en: "Piece or carton. We can prepare today.",
        ar: "قطعة أو كرتون. التجهيز من اليوم.",
      },
      cta: { fr: "Voir", en: "View", ar: "عرض" },
    },
    {
      tone: "tv",
      kicker: { fr: "Cette semaine", en: "This week", ar: "هذا الأسبوع" },
      line: {
        fr: "Encore dispo, réservez votre lot.",
        en: "Still available — reserve your lot.",
        ar: "متبقّى، احجز حصتك.",
      },
      cta: { fr: "Voir", en: "View", ar: "عرض" },
    },
  ] as const

  const slides = products.slice(0, 2).map((product, index) => {
    const template = slideTemplates[index]
    const name = productLabel(product)
    return {
      id: product.id,
      tone: template.tone,
      href: productHref(product.id),
      kicker: template.kicker,
      title: name,
      line: productLine(product, template.line),
      cta: template.cta,
      products: product.image ? [{ name, image: product.image }] : [],
    }
  })

  const tileProduct = products[2] ?? products[0]
  const tiles: ShopShowcaseCopy[] = []

  if (tileProduct) {
    const name = productLabel(tileProduct)
    tiles.push({
      id: "promo",
      href: productHref(tileProduct.id),
      kicker: { fr: "Prix de la semaine", en: "Deal of the week", ar: "سعر الأسبوع" },
      title: name,
      line: productLine(tileProduct, {
        fr: "Tarif négocié sur le carton.",
        en: "Negotiated carton price.",
        ar: "سعر متفاوض على الكرتون.",
      }),
      cta: { fr: "Voir", en: "View", ar: "عرض" },
      products: tileProduct.image ? [{ name, image: tileProduct.image }] : [],
    })
  }

  tiles.push({ ...RDV_TILE, href: contactHref })

  return { slides, tiles }
}

export function productIdFromAnnounceHref(href: string) {
  const match = href.match(/\/(?:gros|shop|tritonis-shop)\/produits\/([^/?#]+)/)
  return match?.[1] || null
}

export function liveShowcaseToAnnouncementDrafts(
  showcase: { slides: ShopShowcaseCopy[]; tiles: ShopShowcaseCopy[] },
) {
  const drafts: Array<{
    slot: ShopAnnounceSlot
    tone: string
    href: string
    productId: string | null
    imageUrl: string | null
    kicker: ShopText
    title: ShopText
    line: ShopText
    cta: ShopText
    sortOrder: number
    isActive: boolean
  }> = []

  showcase.slides.forEach((slide, index) => {
    const imageUrl = slide.products[0]?.image || null
    drafts.push({
      slot: "slide",
      tone: slide.tone || "tws",
      href: slide.href,
      productId: productIdFromAnnounceHref(slide.href),
      imageUrl,
      kicker: slide.kicker,
      title: slide.title,
      line: copyToAdHtml({
        slot: "slide",
        kicker: slide.kicker,
        title: slide.title,
        line: slide.line,
        cta: slide.cta,
        imageUrl,
      }),
      cta: slide.cta,
      sortOrder: index,
      isActive: true,
    })
  })

  showcase.tiles.forEach((tile, index) => {
    const imageUrl = tile.products[0]?.image || null
    drafts.push({
      slot: "tile",
      tone: tile.tone || tile.id || "promo",
      href: tile.href,
      productId: productIdFromAnnounceHref(tile.href),
      imageUrl,
      kicker: tile.kicker,
      title: tile.title,
      line: copyToAdHtml({
        slot: "tile",
        kicker: tile.kicker,
        title: tile.title,
        line: tile.line,
        cta: tile.cta,
        imageUrl,
      }),
      cta: tile.cta,
      sortOrder: index,
      isActive: true,
    })
  })

  return drafts
}

export function announcementToShowcase(row: ShopAnnouncementRecord, products: ShopProduct[]): ShopShowcaseCopy {
  const product = row.productId ? products.find((item) => item.id === row.productId) : undefined
  const title = asText(row.title)
  const resolvedTitle = title.fr.trim() ? title : product ? productLabel(product) : title
  const image = row.imageUrl?.trim() || product?.image || ""
  const html = {
    fr: ensureImageInAdHtml(composeAnnouncementHtml(row, "fr"), image),
    en: ensureImageInAdHtml(composeAnnouncementHtml(row, "en"), image),
    ar: ensureImageInAdHtml(composeAnnouncementHtml(row, "ar"), image),
  }
  return {
    id: row.id,
    tone: row.tone || (row.slot === "tile" ? "promo" : "tws"),
    href: row.href || (product ? `/gros/produits/${product.id}` : "/gros"),
    kicker: asText(row.kicker),
    title: resolvedTitle,
    line: asText(row.line),
    cta: asText(row.cta, "Voir"),
    html,
    products: image ? [{ name: resolvedTitle, image }] : [],
  }
}

export function announcementsToShowcase(rows: ShopAnnouncementRecord[], products: ShopProduct[]) {
  const active = [...rows].filter((row) => row.isActive).sort((a, b) => a.sortOrder - b.sortOrder)
  return {
    slides: active.filter((row) => row.slot === "slide").map((row) => announcementToShowcase(row, products)),
    tiles: active.filter((row) => row.slot === "tile").map((row) => announcementToShowcase(row, products)),
  }
}

export function mergeShopHomeShowcase(
  stored: { slides: ShopShowcaseCopy[]; tiles: ShopShowcaseCopy[] },
  fallback: { slides: ShopShowcaseCopy[]; tiles: ShopShowcaseCopy[] },
) {
  return {
    slides: stored.slides.length ? stored.slides : fallback.slides,
    tiles: stored.tiles.length ? stored.tiles : fallback.tiles,
  }
}
