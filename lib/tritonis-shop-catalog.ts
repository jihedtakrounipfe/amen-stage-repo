import { cache } from "react"
import { prisma } from "@/lib/prisma"
import { getLocalizedText } from "@/lib/i18n"
import { Prisma } from "@prisma/client"
import { expandCategorySlugs } from "@/lib/shop-category-tree"

export const TRITONIS_SHOP_CATALOG_TAG = "tritonis-shop-catalog"

export type TritonisShopProductRow = {
  id: string
  categorySlug: string
  name: unknown
  description: unknown
  price: number
  currency: string
  imageUrl: string | null
  images?: string[]
  origin: string | null
  specs: unknown
  stockQty: number
  isActive: boolean
  sortOrder: number
  createdAt: Date
  updatedAt: Date
  category?: {
    slug: string
    name: unknown
  }
}

function parseJsonColumn(value: unknown) {
  if (value == null) return null
  if (Array.isArray(value) || (typeof value === "object" && !(value instanceof Buffer))) return value
  const text = Buffer.isBuffer(value) ? value.toString("utf8") : String(value)
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

async function hydrateProductSpecs<T extends { id: string; specs?: unknown }>(products: T[]) {
  if (!products.length || products.every((product) => "specs" in product)) return products
  const rows = await prisma.$queryRaw<Array<{ id: string; specs: unknown }>>`
    SELECT id, specs FROM tritonis_shop_products WHERE id IN (${Prisma.join(products.map((product) => product.id))})
  `
  const specMap = new Map(rows.map((row) => [row.id, parseJsonColumn(row.specs)]))
  return products.map((product) => ({
    ...product,
    specs: specMap.get(product.id) ?? product.specs ?? null,
  }))
}

async function loadTritonisShopProductImageRows(productIds: string[]) {
  if (!productIds.length) return [] as Array<{ productId: string; url: string }>

  const delegate = (prisma as { tritonisShopProductImage?: { findMany: Function } })
    .tritonisShopProductImage

  if (delegate?.findMany) {
    return delegate.findMany({
      where: { productId: { in: productIds } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { productId: true, url: true },
    }) as Promise<Array<{ productId: string; url: string }>>
  }

  // Client Prisma pas encore régénéré : table créée via db push, lecture SQL brute.
  try {
    return await prisma.$queryRaw<Array<{ productId: string; url: string }>>`
      SELECT productId, url
      FROM tritonis_shop_product_images
      WHERE productId IN (${Prisma.join(productIds)})
      ORDER BY sortOrder ASC, createdAt ASC
    `
  } catch {
    return []
  }
}

async function hydrateProductImages<T extends { id: string; imageUrl?: string | null }>(products: T[]) {
  if (!products.length) return products.map((product) => ({ ...product, images: [] as string[] }))

  const rows = await loadTritonisShopProductImageRows(products.map((product) => product.id))

  const imagesByProduct = new Map<string, string[]>()
  for (const row of rows) {
    const list = imagesByProduct.get(row.productId) ?? []
    list.push(row.url)
    imagesByProduct.set(row.productId, list)
  }

  return products.map((product) => {
    const gallery = imagesByProduct.get(product.id) ?? []
    const legacy = product.imageUrl?.trim() || null
    // Priorité galerie admin ; sinon imageUrl legacy (Blob ou temporaire).
    const primary = gallery[0] || legacy || null
    const images = gallery.length ? gallery : primary ? [primary] : []
    return {
      ...product,
      imageUrl: primary,
      images,
    }
  })
}

async function loadTritonisShopProducts(includeHidden = false) {
  const products = await prisma.tritonisShopProduct.findMany({
    where: includeHidden ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { category: { select: { slug: true, name: true } } },
  })
  const withSpecs = await hydrateProductSpecs(products)
  return hydrateProductImages(withSpecs)
}

async function loadTritonisShopCategories(includeHidden = false) {
  return prisma.tritonisShopCategory.findMany({
    where: includeHidden ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    include: {
      _count: {
        select: {
          products: { where: includeHidden ? {} : { isActive: true } },
        },
      },
      products: {
        where: includeHidden ? {} : { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
        take: 4,
      },
    },
  })
}

export const listTritonisShopProducts = cache(async (includeHidden = false) => {
  return loadTritonisShopProducts(includeHidden)
})

export const listTritonisShopCategories = cache(async (includeHidden = false) => {
  return loadTritonisShopCategories(includeHidden)
})

export async function listTritonisShopProductsByCategory(slug: string) {
  const categories = await prisma.tritonisShopCategory.findMany({
    select: { slug: true, parentSlug: true },
  })
  const slugs = expandCategorySlugs(categories, slug)
  const products = await prisma.tritonisShopProduct.findMany({
    where: { categorySlug: { in: slugs.length ? slugs : [slug] }, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { category: { select: { slug: true, name: true } } },
  })
  const withSpecs = await hydrateProductSpecs(products)
  return hydrateProductImages(withSpecs)
}

export async function getTritonisShopCategory(slug: string) {
  const category = await prisma.tritonisShopCategory.findFirst({
    where: { slug, isActive: true },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  })
  if (!category) return null

  const [parent, children] = await Promise.all([
    category.parentSlug
      ? prisma.tritonisShopCategory.findFirst({
          where: { slug: category.parentSlug, isActive: true },
          select: { slug: true, name: true },
        })
      : Promise.resolve(null),
    prisma.tritonisShopCategory.findMany({
      where: { parentSlug: slug, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    }),
  ])

  return { ...category, parent, children }
}

export async function getTritonisShopProduct(id: string): Promise<TritonisShopProductRow | null> {
  const product = await prisma.tritonisShopProduct.findUnique({
    where: { id },
    include: { category: { select: { slug: true, name: true } } },
  })
  if (!product) return null
  const [hydrated] = await hydrateProductSpecs([product])
  const [withImages] = await hydrateProductImages([hydrated])
  return withImages as TritonisShopProductRow
}

export function formatTritonisShopProductName(
  product: Pick<TritonisShopProductRow, "name">,
  locale = "fr",
) {
  return getLocalizedText(product.name as Prisma.JsonValue, locale) || "Produit"
}

function shopNumberLocale(locale = "fr") {
  return locale === "ar" ? "ar-TN" : locale === "en" ? "en-CA" : "fr-CA"
}

function shopCurrencyMark(currency = "CAD") {
  const code = (currency || "CAD").toUpperCase()
  if (code === "CAD" || code === "USD") return "$"
  if (code === "EUR") return "€"
  if (code === "GBP") return "£"
  return code
}

export function splitTritonisShopPrice(price: number, currency = "CAD", locale = "fr") {
  const mark = shopCurrencyMark(currency)
  const cents = Math.round(Math.abs(Number(price) || 0) * 100)
  const integer = Math.floor(cents / 100)
  const fraction = String(cents % 100).padStart(2, "0")
  const integerLabel = new Intl.NumberFormat(shopNumberLocale(locale), {
    maximumFractionDigits: 0,
  }).format(integer)
  return {
    currency: mark,
    integer: integerLabel,
    fraction,
    formatted: `${mark}${integerLabel}.${fraction}`,
  }
}

export function formatTritonisShopPrice(price: number, currency: string, locale = "fr") {
  try {
    return new Intl.NumberFormat(shopNumberLocale(locale), {
      style: "currency",
      currency: currency || "CAD",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
    }).format(price)
  } catch {
    return `${shopCurrencyMark(currency)}${price}`
  }
}

/** Image principale : galerie admin d’abord, sinon imageUrl produit. */
export function tritonisShopProductImageUrl(
  product: Pick<TritonisShopProductRow, "imageUrl" | "images"> & { images?: string[] },
) {
  if (product.images?.length) return product.images[0] || null
  return product.imageUrl?.trim() || null
}
