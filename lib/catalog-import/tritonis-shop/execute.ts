import type { PrismaClient } from "@prisma/client"
import { validateTritonisShopExport, type ShopAnnouncement, type ShopCategory, type ShopImage, type ShopProduct } from "./validate"

type Row = { id: string }
type SlugRow = { id: string; slug: string }

export type ShopTx = {
  tritonisShopCategory: {
    findUnique(args: { where: { id?: string; slug?: string } }): Promise<SlugRow | null>
    create(args: { data: ShopCategory }): Promise<unknown>
  }
  tritonisShopProduct: {
    findUnique(args: { where: { id: string } }): Promise<Row | null>
    create(args: { data: ShopProduct }): Promise<unknown>
  }
  tritonisShopProductImage: {
    findUnique(args: { where: { id: string } }): Promise<Row | null>
    create(args: { data: ShopImage }): Promise<unknown>
  }
  tritonisShopAnnouncement: {
    findUnique(args: { where: { id: string } }): Promise<Row | null>
    create(args: { data: ShopAnnouncement }): Promise<unknown>
  }
}

export type ShopDatabase = {
  $transaction<T>(fn: (tx: ShopTx) => Promise<T>, options?: { timeout?: number }): Promise<T>
}

export type ShopWriteResult = {
  created: { categories: number; products: number; productImages: number; announcements: number }
  skipped: { categories: number; products: number; productImages: number; announcements: number }
}

export async function executeTritonisShopImport(
  db: ShopDatabase | Pick<PrismaClient, "$transaction">,
  input: unknown,
): Promise<ShopWriteResult> {
  const parsed = validateTritonisShopExport(input)
  if (!parsed.ok) {
    const error = new Error(`Export Tritonis Shop invalide (${parsed.errors.length} erreurs).`)
    ;(error as Error & { issues: typeof parsed.errors }).issues = parsed.errors
    throw error
  }
  return (db as ShopDatabase).$transaction((tx) => writeShop(tx, parsed), { timeout: 120000 })
}

async function writeShop(tx: ShopTx, parsed: ReturnType<typeof validateTritonisShopExport>): Promise<ShopWriteResult> {
  const created = { categories: 0, products: 0, productImages: 0, announcements: 0 }
  const skipped = { categories: 0, products: 0, productImages: 0, announcements: 0 }

  for (const category of parsed.categories) {
    const byId = await tx.tritonisShopCategory.findUnique({ where: { id: category.id } })
    const bySlug = await tx.tritonisShopCategory.findUnique({ where: { slug: category.slug } })
    if (byId && bySlug && byId.id !== bySlug.id) throw new Error(`Conflit de catégorie : ${category.slug}.`)
    if ((byId && byId.id !== category.id) || (bySlug && bySlug.id !== category.id)) {
      throw new Error(`Conflit de catégorie : ${category.slug}.`)
    }
    if (byId || bySlug) {
      skipped.categories += 1
      continue
    }
    await tx.tritonisShopCategory.create({ data: category })
    created.categories += 1
  }

  for (const product of parsed.products) {
    const existing = await tx.tritonisShopProduct.findUnique({ where: { id: product.id } })
    if (existing) {
      skipped.products += 1
      continue
    }
    await tx.tritonisShopProduct.create({ data: product })
    created.products += 1
  }

  for (const image of parsed.productImages) {
    const existing = await tx.tritonisShopProductImage.findUnique({ where: { id: image.id } })
    if (existing) {
      skipped.productImages += 1
      continue
    }
    await tx.tritonisShopProductImage.create({ data: image })
    created.productImages += 1
  }

  for (const announcement of parsed.announcements) {
    const existing = await tx.tritonisShopAnnouncement.findUnique({ where: { id: announcement.id } })
    if (existing) {
      skipped.announcements += 1
      continue
    }
    await tx.tritonisShopAnnouncement.create({ data: announcement })
    created.announcements += 1
  }

  return { created, skipped }
}
