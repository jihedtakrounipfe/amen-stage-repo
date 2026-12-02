import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { monthKey, createCustomerReturn } from "@/lib/ops/service"
import { returnableLines, returnPrice } from "@/lib/ops/returns"
import { withNumberRetry } from "@/lib/ops/numbering"

/**
 * Annulation d'un ticket ou d'un BL : la marchandise revient à son emplacement, le véhicule redevient
 * disponible et les écritures sont contrepassées. Une facture ne s'annule pas : elle est soldée par un avoir.
 */
export async function cancelSale(documentId: string) {
  const ctx = await getOpsContext()
  if (!ctx.canCancel) throw new Error("Droit insuffisant : annuler une vente")
  const doc = await prisma.opsDocument.findUnique({ where: { id: documentId }, include: { lines: true, ledger: true } })
  if (!doc) throw new Error("Pièce introuvable")
  if (doc.status === "CANCELLED") throw new Error("Pièce déjà annulée")
  if (doc.kind === "AVOIR") throw new Error("Un avoir ne s'annule pas")

  if (doc.kind === "INVOICE") return creditInvoice(doc.id)

  const invoiced = await prisma.opsDocument.findFirst({
    where: { kind: "INVOICE", status: { not: "CANCELLED" }, OR: [{ sourceDocumentId: doc.id }, ...(doc.invoicedById ? [{ id: doc.invoicedById }] : [])] },
    select: { number: true },
  })
  if (invoiced) throw new Error(`Ce BL est facturé (${invoiced.number}) : faites un avoir sur la facture`)
  // Un retour partiel a déjà remis une partie en stock : annuler rendrait tout une seconde fois.
  const credited = await prisma.opsDocument.findFirst({ where: { kind: "AVOIR", sourceDocumentId: doc.id, status: { not: "CANCELLED" } }, select: { number: true } })
  if (credited) throw new Error(`Un avoir existe déjà sur cette pièce (${credited.number}) : faites un avoir pour le reste`)

  await prisma.$transaction(async (tx) => {
    // Stock : on rend exactement ce que la vente a sorti (mouvements de la vente), sinon d'après les lignes.
    const saleMoves = doc.idempotencyKey && doc.locationId
      ? await tx.opsStockMove.findMany({ where: { reason: "SALE", ref: doc.idempotencyKey, locationId: doc.locationId } })
      : []
    const back = new Map<string, number>()
    if (saleMoves.length) {
      for (const move of saleMoves) back.set(move.productId, (back.get(move.productId) ?? 0) - move.qty)
    } else if (doc.locationId && doc.channel !== "DROP" && doc.channel !== "WEB") {
      for (const line of doc.lines) if (line.productId) back.set(line.productId, (back.get(line.productId) ?? 0) + line.qty * line.packSize)
    }
    for (const [productId, qty] of back) {
      if (!doc.locationId || qty <= 0) continue
      const stock = await tx.opsStock.findUnique({ where: { productId_locationId: { productId, locationId: doc.locationId } } })
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId, locationId: doc.locationId } },
        update: { onHand: (stock?.onHand ?? 0) + qty },
        create: { productId, locationId: doc.locationId, onHand: qty, reserved: 0 },
      })
      await tx.opsStockMove.create({ data: { productId, locationId: doc.locationId, qty, reason: "RETURN", ref: `ANNUL ${doc.number}` } })
    }
    for (const line of doc.lines) {
      if (line.vehicleId) await tx.opsVehicle.update({ where: { id: line.vehicleId }, data: { status: "IN_STOCK" } }).catch(() => undefined)
    }
    // Écritures contrepassées le jour de l'annulation (le mois d'origine reste tel quel).
    if (doc.ledger.length) {
      await tx.opsLedgerLine.createMany({
        data: doc.ledger.map((line) => ({
          month: monthKey(),
          activity: line.activity,
          account: line.account,
          label: `Annulation ${doc.number} : ${line.label}`,
          debitMillimes: line.creditMillimes,
          creditMillimes: line.debitMillimes,
          documentId: doc.id,
          ref: doc.number,
        })),
      })
    }
    await tx.opsDocument.update({
      where: { id: doc.id },
      data: { status: "CANCELLED", note: [doc.note, `Annulé le ${new Date().toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" })}`].filter(Boolean).join(" · ") },
    })
  })
  return { kind: "cancelled" as const, number: doc.number }
}

/** Facture soldée par un avoir total : la marchandise revient en stock et le client est crédité. */
async function creditInvoice(invoiceId: string) {
  const invoice = await prisma.opsDocument.findUnique({ where: { id: invoiceId }, include: { lines: true } })
  if (!invoice) throw new Error("Facture introuvable")
  if (invoice.lines.some((line) => !line.productId)) throw new Error("Facture avec prestation ou véhicule : faites l'avoir depuis « Retour / avoir »")
  if (!invoice.locationId) throw new Error("Facture sans emplacement de stock : faites l'avoir depuis « Retour / avoir »")
  // Avoirs partiels déjà faits sur cette facture : on ne reprend que le reste.
  const previous = await prisma.opsDocumentLine.findMany({ where: { document: { sourceDocumentId: invoice.id, kind: "AVOIR", status: { not: "CANCELLED" } } } })
  const left = returnableLines(invoice.lines, previous).flatMap((row) => {
    const cartons = row.packSize > 1 ? Math.floor(row.pieces / row.packSize) : 0
    const pieces = row.pieces - cartons * row.packSize
    return [
      ...(cartons ? [{ productId: row.productId, qty: cartons, packSize: row.packSize, unitHtMillimes: returnPrice(row, row.packSize) }] : []),
      ...(pieces ? [{ productId: row.productId, qty: pieces, packSize: 1, unitHtMillimes: returnPrice(row, 1) }] : []),
    ]
  })
  if (!left.length) throw new Error("Tout a déjà été repris par avoir sur cette facture")
  const avoir = await withNumberRetry(() =>
    createCustomerReturn({
      customerId: invoice.customerId,
      locationId: invoice.locationId as string,
      sourceDocumentId: invoice.id,
      cashRefund: false,
      lines: left,
    }),
  )
  return { kind: "avoir" as const, number: avoir.number }
}
