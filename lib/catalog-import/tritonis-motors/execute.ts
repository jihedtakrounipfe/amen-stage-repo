import type { PrismaClient } from "@prisma/client"
import {
  validateTritonisMotorsExport,
  type MotorsArticle,
  type MotorsTestimonial,
  type MotorsVehicle,
} from "./validate"

type UnitRow = { id: string; businessUnit: string }
type ArticleRow = UnitRow & { slug: string }

export type MotorsTx = {
  vehicle: {
    findUnique(args: { where: { id: string } }): Promise<UnitRow | null>
    create(args: { data: Omit<MotorsVehicle, "publishedAt"> & { publishedAt?: never } }): Promise<unknown>
  }
  article: {
    findUnique(args: { where: { id?: string; slug?: string } }): Promise<ArticleRow | null>
    create(args: { data: Omit<MotorsArticle, "publishedAt"> & { publishedAt: Date | null } }): Promise<unknown>
  }
  testimonial: {
    findUnique(args: { where: { id: string } }): Promise<UnitRow | null>
    create(args: { data: MotorsTestimonial }): Promise<unknown>
  }
}

export type MotorsDatabase = {
  $transaction<T>(fn: (tx: MotorsTx) => Promise<T>, options?: { timeout?: number }): Promise<T>
}

export type MotorsWriteResult = {
  created: { vehicles: number; articles: number; testimonials: number }
  skipped: { vehicles: number; articles: number; testimonials: number }
}

export async function executeTritonisMotorsImport(
  db: MotorsDatabase | Pick<PrismaClient, "$transaction">,
  input: unknown,
): Promise<MotorsWriteResult> {
  const parsed = validateTritonisMotorsExport(input)
  if (!parsed.ok) {
    const error = new Error(`Export Tritonis Motors invalide (${parsed.errors.length} erreurs).`)
    ;(error as Error & { issues: typeof parsed.errors }).issues = parsed.errors
    throw error
  }
  return (db as MotorsDatabase).$transaction((tx) => writeMotors(tx, parsed), { timeout: 120000 })
}

function assertTrading(existing: UnitRow | null, label: string) {
  if (existing && existing.businessUnit !== "TRADING") {
    throw new Error(`Conflit ${label} : un enregistrement d'une autre activité existe déjà.`)
  }
}

async function writeMotors(tx: MotorsTx, parsed: ReturnType<typeof validateTritonisMotorsExport>): Promise<MotorsWriteResult> {
  const created = { vehicles: 0, articles: 0, testimonials: 0 }
  const skipped = { vehicles: 0, articles: 0, testimonials: 0 }

  for (const vehicle of parsed.vehicles) {
    const existing = await tx.vehicle.findUnique({ where: { id: vehicle.id } })
    assertTrading(existing, "véhicule")
    if (existing) {
      skipped.vehicles += 1
      continue
    }
    await tx.vehicle.create({ data: vehicle })
    created.vehicles += 1
  }

  for (const article of parsed.articles) {
    const byId = await tx.article.findUnique({ where: { id: article.id } })
    const bySlug = await tx.article.findUnique({ where: { slug: article.slug } })
    assertTrading(byId, "article")
    assertTrading(bySlug, "article")
    if ((byId && byId.id !== article.id) || (bySlug && bySlug.id !== article.id)) {
      throw new Error("Conflit article : le slug appartient à un autre enregistrement.")
    }
    if (byId || bySlug) {
      skipped.articles += 1
      continue
    }
    await tx.article.create({
      data: { ...article, publishedAt: article.publishedAt ? new Date(article.publishedAt) : null },
    })
    created.articles += 1
  }

  for (const testimonial of parsed.testimonials) {
    const existing = await tx.testimonial.findUnique({ where: { id: testimonial.id } })
    assertTrading(existing, "témoignage")
    if (existing) {
      skipped.testimonials += 1
      continue
    }
    await tx.testimonial.create({ data: testimonial })
    created.testimonials += 1
  }

  return { created, skipped }
}
