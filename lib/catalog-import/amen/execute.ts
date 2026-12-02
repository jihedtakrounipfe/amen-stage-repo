import type { PrismaClient } from "@prisma/client"
import {
  validateAmenPublicCatalog,
  type AmenAnnouncement,
  type AmenCategory,
  type AmenImage,
  type AmenProduct,
  type AmenVehicle,
  type Issue,
} from "./validate"

type Row = { id: string }
type CategoryRow = { id: string; slug: string }
type VehicleRow = { id: string; businessUnit: string }

export type AmenTx = {
  amenShopCategory: {
    findUnique(args: { where: { id?: string; slug?: string } }): Promise<CategoryRow | null>
    create(args: { data: AmenCategory | Omit<AmenCategory, "id"> }): Promise<unknown>
  }
  amenShopProduct: {
    findUnique(args: { where: { id: string } }): Promise<Row | null>
    create(args: { data: AmenProduct }): Promise<unknown>
  }
  shopProductImage: {
    findUnique(args: { where: { id: string } }): Promise<Row | null>
    create(args: { data: AmenImage }): Promise<unknown>
  }
  amenShopAnnouncement: {
    findUnique(args: { where: { id: string } }): Promise<Row | null>
    create(args: { data: AmenAnnouncement }): Promise<unknown>
  }
  vehicle: {
    findUnique(args: { where: { id: string } }): Promise<VehicleRow | null>
    create(args: { data: AmenVehicle }): Promise<unknown>
  }
}

export type AmenDatabase = {
  $transaction<T>(fn: (tx: AmenTx) => Promise<T>, options?: { timeout?: number }): Promise<T>
}

export type AmenWriteResult = {
  created: { categories: number; products: number; productImages: number; announcements: number; vehicles: number }
  skipped: { categories: number; products: number; productImages: number; announcements: number; vehicles: number }
}

export async function executeAmenPublicImport(
  db: AmenDatabase | Pick<PrismaClient, "$transaction">,
  input: unknown,
): Promise<AmenWriteResult> {
  const parsed = validateAmenPublicCatalog(input)
  if (!parsed.ok) {
    const error = new Error(`Export Amen invalide (${parsed.errors.length} erreurs).`)
    ;(error as Error & { issues: Issue[] }).issues = parsed.errors
    throw error
  }
  return (db as AmenDatabase).$transaction((tx) => writeAmen(tx, parsed), { timeout: 120000 })
}

function categoryData(category: AmenCategory) {
  const data = {
    slug: category.slug,
    icon: category.icon,
    name: category.name,
    tagline: category.tagline,
    description: category.description,
    items: category.items,
    origins: category.origins,
    moq: category.moq,
    leadTime: category.leadTime,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    parentSlug: category.parentSlug,
  }
  return category.id ? { ...data, id: category.id } : data
}

async function writeAmen(tx: AmenTx, parsed: ReturnType<typeof validateAmenPublicCatalog>): Promise<AmenWriteResult> {
  const created = { categories: 0, products: 0, productImages: 0, announcements: 0, vehicles: 0 }
  const skipped = { categories: 0, products: 0, productImages: 0, announcements: 0, vehicles: 0 }

  for (const category of parsed.categories) {
    const byId = category.id ? await tx.amenShopCategory.findUnique({ where: { id: category.id } }) : null
    const bySlug = await tx.amenShopCategory.findUnique({ where: { slug: category.slug } })
    if (byId && byId.slug !== category.slug) throw new Error(`Conflit de catégorie : ${category.slug}.`)
    if (bySlug && category.id && bySlug.id !== category.id) throw new Error(`Conflit de catégorie : ${category.slug}.`)
    if (byId && bySlug && byId.id !== bySlug.id) throw new Error(`Conflit de catégorie : ${category.slug}.`)
    if (byId || bySlug) {
      skipped.categories += 1
      continue
    }
    await tx.amenShopCategory.create({ data: categoryData(category) })
    created.categories += 1
  }

  for (const product of parsed.products) {
    const existing = await tx.amenShopProduct.findUnique({ where: { id: product.id } })
    if (existing) {
      skipped.products += 1
      continue
    }
    await tx.amenShopProduct.create({ data: product })
    created.products += 1
  }

  for (const image of parsed.productImages) {
    const existing = await tx.shopProductImage.findUnique({ where: { id: image.id } })
    if (existing) {
      skipped.productImages += 1
      continue
    }
    await tx.shopProductImage.create({ data: image })
    created.productImages += 1
  }

  for (const announcement of parsed.announcements) {
    const existing = await tx.amenShopAnnouncement.findUnique({ where: { id: announcement.id } })
    if (existing) {
      skipped.announcements += 1
      continue
    }
    await tx.amenShopAnnouncement.create({ data: announcement })
    created.announcements += 1
  }

  for (const vehicle of parsed.vehicles) {
    if (vehicle.businessUnit !== "AMEN" || vehicle.channel !== "PUBLIC" || vehicle.condition !== "occasion") {
      throw new Error("Conflit véhicule : classification publique Amen requise.")
    }
    if (vehicle.status !== "AVAILABLE" && vehicle.status !== "SOLD") {
      throw new Error("Conflit véhicule : statut public refusé.")
    }
    const existing = await tx.vehicle.findUnique({ where: { id: vehicle.id } })
    if (existing && existing.businessUnit !== "AMEN") {
      throw new Error("Conflit véhicule : un enregistrement d'une autre activité existe déjà.")
    }
    if (existing) {
      skipped.vehicles += 1
      continue
    }
    await tx.vehicle.create({ data: vehicle })
    created.vehicles += 1
  }

  return { created, skipped }
}
