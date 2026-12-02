import { prisma } from "@/lib/prisma"

/**
 * BL déjà facturés, sous la même forme que l'ancienne requête (`{ sourceDocumentId }`) pour la remplacer partout :
 * - facture tirée d'un seul BL (ancien lien : facture → BL) ;
 * - BL repris dans une facture (lien BL → facture, aussi pour une facture qui regroupe plusieurs BL).
 * Une facture annulée ne compte pas.
 */
export async function invoicedDeliveryRows(): Promise<Array<{ sourceDocumentId: string | null }>> {
  const [legacy, linked] = await Promise.all([
    prisma.opsDocument.findMany({ where: { kind: "INVOICE", sourceDocumentId: { not: null }, status: { not: "CANCELLED" } }, select: { sourceDocumentId: true } }),
    prisma.opsDocument.findMany({ where: { kind: "DELIVERY", invoicedById: { not: null } }, select: { id: true, invoicedById: true } }).catch(() => [] as Array<{ id: string; invoicedById: string | null }>),
  ])
  if (!linked.length) return legacy
  const live = new Set(
    (await prisma.opsDocument.findMany({ where: { id: { in: [...new Set(linked.map((row) => row.invoicedById as string))] }, status: { not: "CANCELLED" } }, select: { id: true } })).map((row) => row.id),
  )
  return [...legacy, ...linked.filter((row) => live.has(row.invoicedById as string)).map((row) => ({ sourceDocumentId: row.id }))]
}

export async function invoicedDeliveryIds() {
  return new Set((await invoicedDeliveryRows()).map((row) => row.sourceDocumentId).filter((id): id is string => Boolean(id)))
}
