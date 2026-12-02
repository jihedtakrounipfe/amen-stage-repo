import { cache } from "react"
import { prisma } from "@/lib/prisma"
import type {
  ShopCategory,
  ShopProduct,
  ShopProductChannel,
  ShopProductDetail,
  ShopText,
} from "@/lib/amen-shop-catalog"

export type ShopCatalogSnapshot = {
  categories: ShopCategory[]
  products: ShopProduct[]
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

function asTextList(value: unknown): ShopText[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => asText(item))
}

function asSpecs(value: unknown): ShopProductDetail[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => {
    const row = (item || {}) as { label?: unknown; value?: unknown }
    return { label: asText(row.label), value: asText(row.value) }
  })
}

function asChannel(value: string): ShopProductChannel {
  return value === "wholesale" ? "wholesale" : "retail"
}

const EMPTY_CATALOG: ShopCatalogSnapshot = { categories: [], products: [] }

async function loadProductImages() {
  try {
    return await prisma.shopProductImage.findMany({
      orderBy: [{ productId: "asc" }, { sortOrder: "asc" }],
      select: { productId: true, url: true },
    })
  } catch {
    return []
  }
}

async function loadParentSlugBySlug() {
  try {
    const rows = await prisma.$queryRaw<Array<{ slug: string; parentSlug: string | null }>>`
      SELECT slug, parentSlug FROM amen_shop_categories
    `
    return new Map(rows.map((row) => [row.slug, row.parentSlug ?? null]))
  } catch {
    return new Map<string, string | null>()
  }
}

async function loadCatalogFromDb(): Promise<ShopCatalogSnapshot> {
  const [categoryRows, productRows, parentSlugs] = await Promise.all([
    prisma.amenShopCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.amenShopProduct.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    loadParentSlugBySlug(),
  ])

  const imageRows = await loadProductImages()
  const imagesByProduct = new Map<string, string[]>()
  for (const image of imageRows) {
    const url = image.url.trim()
    if (!url) continue
    const owned =
      url.includes("blob.vercel-storage.com") ||
      url.startsWith("/shop/") ||
      url.startsWith("/")
    if (!owned && /^https?:\/\//i.test(url)) continue
    const list = imagesByProduct.get(image.productId) ?? []
    list.push(url)
    imagesByProduct.set(image.productId, list)
  }

  const categories: ShopCategory[] = categoryRows.map((row) => ({
    slug: row.slug,
    icon: row.icon as ShopCategory["icon"],
    name: asText(row.name, row.slug),
    tagline: asText(row.tagline),
    description: asText(row.description),
    items: asTextList(row.items),
    origins: asTextList(row.origins),
    moq: asText(row.moq),
    leadTime: asText(row.leadTime),
    parentSlug: row.parentSlug ?? parentSlugs.get(row.slug) ?? null,
  }))

  const products: ShopProduct[] = productRows.map((row) => {
    const name = asText(row.name, row.id)
    const images = imagesByProduct.get(row.id) ?? []
    return {
      id: row.id,
      categorySlug: row.categorySlug,
      channel: asChannel(row.channel),
      kind: row.kind ?? undefined,
      name,
      description: asText(row.description, name.fr),
      spec: asText(row.spec),
      specs: asSpecs(row.specs),
      moq: row.moq,
      priceTnd: row.priceTnd,
      images,
      image: images[0] || "",
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      createdAt: row.createdAt.toISOString(),
    }
  })

  return { categories, products }
}

export const getShopCatalog = cache(async (): Promise<ShopCatalogSnapshot> => {
  try {
    return await loadCatalogFromDb()
  } catch {
    return EMPTY_CATALOG
  }
})

export async function getLiveShopProduct(id: string) {
  const { products } = await getShopCatalog()
  return products.find((product) => product.id === id)
}

export async function getLiveShopCategory(slug: string) {
  const { categories } = await getShopCatalog()
  return categories.find((category) => category.slug === slug)
}

export function fallbackShopText(fr: string, en = fr, ar = fr): ShopText {
  return { fr, en, ar }
}
