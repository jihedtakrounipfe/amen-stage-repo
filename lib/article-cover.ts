import { getLocalizedText } from "@/lib/i18n"

export type ArticleCoverBrand = "trading" | "amen"
export type ArticleCoverTheme =
  | "fcr"
  | "electric"
  | "family"
  | "shipping"
  | "maghreb"
  | "legal"
  | "fiscal"
  | "guide"
  | "market"
  | "news"

export type CoverItem = {
  slug: string
  title?: string | null
  excerpt?: string | null
  category?: string | null
}

export function coverItemsFromArticles(
  rows: Array<{ slug: string; title?: unknown; excerpt?: unknown; category?: string | null }>,
  locale: string
): CoverItem[] {
  return rows.map((row) => ({
    slug: row.slug,
    title: getLocalizedText(row.title as never, locale) || getLocalizedText(row.title as never, "fr"),
    excerpt: getLocalizedText(row.excerpt as never, "fr"),
    category: row.category,
  }))
}

export type AssignedCover = {
  src: string
  theme: ArticleCoverTheme
}

type PoolPhoto = {
  id: string
  src: string
  tags: ArticleCoverTheme[]
}

/** Une photo = un article. Jamais réutilisée tant qu’il reste des visuels libres. */
const PHOTO_POOL: PoolPhoto[] = [
  { id: "customs-desk", src: "/trading/articles/u-customs-desk.webp", tags: ["fcr", "fiscal"] },
  { id: "fcr-docs", src: "/trading/articles/cover-fcr.webp", tags: ["fcr", "guide"] },
  { id: "ev-sun", src: "/trading/articles/u-ev-sun.webp", tags: ["electric", "market"] },
  { id: "ev-charge", src: "/trading/articles/cover-electric.webp", tags: ["electric"] },
  { id: "su7", src: "/trading/articles/cover-market.webp", tags: ["electric", "news", "market"] },
  { id: "luxury-interior", src: "/trading/articles/u-luxury-interior.webp", tags: ["guide"] },
  { id: "porsche", src: "/trading/articles/cover-guide.webp", tags: ["guide", "news"] },
  { id: "autoshow", src: "/trading/articles/u-autoshow.webp", tags: ["news", "guide"] },
  { id: "byd", src: "/trading/articles/cover-news.webp", tags: ["news", "electric"] },
  { id: "family-snow", src: "/trading/articles/cover-family.webp", tags: ["family"] },
  { id: "maghreb-suv", src: "/trading/articles/u-maghreb-suv.webp", tags: ["maghreb", "family"] },
  { id: "maghreb-flags", src: "/trading/articles/cover-maghreb.webp", tags: ["maghreb"] },
  { id: "car-carrier", src: "/trading/articles/u-car-carrier.webp", tags: ["shipping"] },
  { id: "warehouse", src: "/trading/articles/cover-shipping.webp", tags: ["shipping"] },
  { id: "law-desk", src: "/trading/articles/u-law-desk.webp", tags: ["legal"] },
  { id: "justice", src: "/trading/articles/cover-legal.webp", tags: ["legal"] },
  { id: "tax-desk", src: "/trading/articles/u-tax-desk.webp", tags: ["fiscal"] },
  { id: "fiscal-papers", src: "/trading/articles/cover-fiscal.webp", tags: ["fiscal", "fcr"] },
]

const CATEGORY_THEME: Record<string, ArticleCoverTheme> = {
  GUIDES_PRATIQUES: "guide",
  CONSEILS_ACHAT: "guide",
  CONSEILS: "guide",
  NOUVEAUTES: "news",
  ACTUALITES_MARCHE: "market",
  OPPORTUNITES: "market",
  REGLEMENTATION: "legal",
  FISCAL: "fiscal",
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function haystack(parts: Array<string | null | undefined>): string {
  return normalize(parts.filter(Boolean).join(" "))
}

function hasAny(text: string, needles: string[]): boolean {
  return needles.some((n) => text.includes(normalize(n)))
}

export function resolveArticleTheme(input: CoverItem): ArticleCoverTheme {
  const text = haystack([input.title, input.excerpt, input.slug, input.category])

  if (hasAny(text, ["fcr", "fiche de circulation", "homologation", "carte grise tunis"])) {
    return "fcr"
  }
  if (
    hasAny(text, [
      "electri",
      "electric",
      "hybride",
      "hybrid",
      "phev",
      "byd",
      "tesla",
      "batterie",
      "mobilite",
      "durable",
      "ecolog",
      "كهرب",
    ])
  ) {
    return "electric"
  }
  if (hasAny(text, ["luxe", "luxury", "haut de gamme", "vehicule de luxe"])) {
    return "guide"
  }
  if (hasAny(text, ["famille", "family", "7 places", "8 places", "suv familial"])) {
    return "family"
  }
  if (
    hasAny(text, [
      "tunisie",
      "tunisia",
      "algerie",
      "algeria",
      "libye",
      "libya",
      "maghreb",
      "mena",
      "تونس",
      "الجزائر",
    ])
  ) {
    if (hasAny(text, ["import", "export", "douane", "fret", "maritime", "asie", "chine"])) {
      return "shipping"
    }
    return "maghreb"
  }
  if (
    hasAny(text, [
      "import",
      "export",
      "fret",
      "maritime",
      "cargo",
      "container",
      "conteneur",
      "asie",
      "chine",
      "japon",
      "coree",
      "shipping",
      "logistique",
      "استيراد",
      "تصدير",
    ])
  ) {
    return "shipping"
  }
  if (hasAny(text, ["tva", "fiscal", "taxe", "impot", "droits de douane", "droit de douane", "ضريب"])) {
    return "fiscal"
  }
  if (
    hasAny(text, [
      "reglement",
      "decret",
      "circulaire",
      "loi ",
      "legal",
      "legislation",
      "code de",
      "procedure",
      "قانون",
      "تشريع",
    ])
  ) {
    return "legal"
  }
  if (hasAny(text, ["guide", "comment ", "etapes", "conseil", "checklist"])) {
    return "guide"
  }
  if (hasAny(text, ["marche", "prix", "tendance", "opportunite", "cotation"])) {
    return "market"
  }

  return CATEGORY_THEME[input.category || ""] || "news"
}

function photoScore(photo: PoolPhoto, theme: ArticleCoverTheme): number {
  const i = photo.tags.indexOf(theme)
  if (i === 0) return 300
  if (i > 0) return 120 - i * 10
  return 0
}

/**
 * Attribution stable : tri par slug, chaque photo du pool n’est donnée qu’une fois.
 * Si plus d’articles que de photos, les suivants n’ont pas de src (cover éditoriale unique).
 */
export function buildUniqueCoverMap(items: CoverItem[]): Record<string, AssignedCover> {
  const seen = new Set<string>()
  const unique = items.filter((item) => {
    if (!item.slug || seen.has(item.slug)) return false
    seen.add(item.slug)
    return true
  })
  unique.sort((a, b) => a.slug.localeCompare(b.slug))

  const used = new Set<string>()
  const map: Record<string, AssignedCover> = {}

  for (const item of unique) {
    const theme = resolveArticleTheme(item)
    const ranked = [...PHOTO_POOL].sort((a, b) => {
      const d = photoScore(b, theme) - photoScore(a, theme)
      if (d !== 0) return d
      return a.id.localeCompare(b.id)
    })
    const pick = ranked.find((p) => !used.has(p.id))
    if (pick) {
      used.add(pick.id)
      map[item.slug] = { src: pick.src, theme }
    } else {
      map[item.slug] = { src: "", theme }
    }
  }

  return map
}

export function articleCoverCaption(theme: ArticleCoverTheme, locale: string): string {
  const fr: Record<ArticleCoverTheme, string> = {
    fcr: "FCR · Tunisie",
    electric: "Électrique & hybride",
    family: "Véhicules familiaux",
    shipping: "Import · Export",
    maghreb: "Maghreb · MENA",
    legal: "Réglementation",
    fiscal: "Fiscalité & douane",
    guide: "Guide pratique",
    market: "Marché automobile",
    news: "Actualité",
  }
  const en: Record<ArticleCoverTheme, string> = {
    fcr: "FCR · Tunisia",
    electric: "Electric & hybrid",
    family: "Family vehicles",
    shipping: "Import · Export",
    maghreb: "Maghreb · MENA",
    legal: "Regulation",
    fiscal: "Tax & customs",
    guide: "Practical guide",
    market: "Auto market",
    news: "News",
  }
  const ar: Record<ArticleCoverTheme, string> = {
    fcr: "FCR · تونس",
    electric: "كهربائي وهجين",
    family: "سيارات عائلية",
    shipping: "استيراد · تصدير",
    maghreb: "المغرب العربي",
    legal: "التنظيم",
    fiscal: "الضرائب والجمارك",
    guide: "دليل عملي",
    market: "سوق السيارات",
    news: "أخبار",
  }
  if (locale.startsWith("en")) return en[theme]
  if (locale.startsWith("ar")) return ar[theme]
  return fr[theme]
}
