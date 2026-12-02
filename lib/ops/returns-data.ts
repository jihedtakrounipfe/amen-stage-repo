import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { assertCustomerAccess } from "@/lib/ops/guards"
import { returnableLines, type Returnable } from "@/lib/ops/returns"

export type ReturnSourceDoc = { id: string; number: string; kind: string; date: string; totalMillimes: number }
export type ReturnSource = {
  id: string
  number: string
  kind: string
  customerId: string | null
  locationId: string | null
  lines: Array<Returnable & { name: string; unitsPerCarton: number; unitSale: boolean }>
}

/** Pièces récentes d'un client (12 mois) sur lesquelles un avoir est possible. */
export async function returnSourcesOf(ctx: OpsContext, customerId: string): Promise<ReturnSourceDoc[]> {
  await assertCustomerAccess(ctx, customerId)
  const docs = await prisma.opsDocument.findMany({
    where: { customerId, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, status: { not: "CANCELLED" }, createdAt: { gte: new Date(Date.now() - 365 * 86_400_000) } },
    select: { id: true, number: true, kind: true, createdAt: true, totalMillimes: true },
    orderBy: { createdAt: "desc" },
    take: 60,
  })
  return docs.map((doc) => ({
    id: doc.id,
    number: doc.number,
    kind: doc.kind,
    date: doc.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Tunis" }),
    totalMillimes: doc.totalMillimes,
  }))
}

/** Ce qui reste à reprendre sur une pièce : lignes vendues moins avoirs déjà faits, au prix de la vente. */
export async function returnSourceOf(ctx: OpsContext, documentId: string): Promise<ReturnSource> {
  const doc = await prisma.opsDocument.findUnique({ where: { id: documentId }, include: { lines: true } })
  if (!doc || doc.kind === "AVOIR") throw new Error("Pièce introuvable")
  if (doc.status === "CANCELLED") throw new Error(`La pièce ${doc.number} est annulée`)
  if (doc.customerId) await assertCustomerAccess(ctx, doc.customerId)
  else if (!ctx.seeAllClients && doc.sellerUserId !== ctx.userId) throw new Error("Pièce non autorisée")
  const previous = await prisma.opsDocumentLine.findMany({ where: { document: { sourceDocumentId: doc.id, kind: "AVOIR", status: { not: "CANCELLED" } } } })
  const rows = returnableLines(doc.lines, previous)
  const products = await prisma.opsProduct.findMany({
    where: { id: { in: rows.map((row) => row.productId) } },
    select: { id: true, name: true, unitsPerCarton: true, unitSale: true },
  })
  const byId = new Map(products.map((product) => [product.id, product]))
  return {
    id: doc.id,
    number: doc.number,
    kind: doc.kind,
    customerId: doc.customerId,
    locationId: doc.locationId,
    lines: rows.map((row) => {
      const product = byId.get(row.productId)
      return { ...row, name: product?.name ?? row.label, unitsPerCarton: product?.unitsPerCarton ?? 1, unitSale: product?.unitSale ?? true }
    }),
  }
}
