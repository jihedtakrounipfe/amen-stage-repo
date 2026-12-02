import { prisma } from "@/lib/prisma"
import type { Prisma } from "@prisma/client"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { nextInSeries, withNumberRetry } from "@/lib/ops/numbering"

/**
 * Bons de transfert entre dépôts et magasins.
 *
 * Règles :
 * - on n'envoie que depuis un emplacement dont on est responsable du stock, et seulement ce qui est disponible ;
 * - à l'envoi, la marchandise quitte le départ et reste « en transit » sur le bon ;
 * - elle n'entre à l'arrivée qu'une fois comptée et validée par un responsable du stock d'arrivée
 *   (si l'expéditeur l'est aussi, la réception est faite dans la foulée) ;
 * - un manque à la réception met le bon « en écart » : la direction ou la finance le règle
 *   (marchandise retrouvée et remise au départ, ou perte constatée) ;
 * - tant que rien n'est reçu, l'expéditeur peut annuler et le responsable d'arrivée peut refuser : le stock revient au départ.
 * Les voitures passent par les bons de sortie et les arrêtés du soir, pas par les transferts.
 */

export type TransferLineInput = { productId: string; qty: number }

type Tx = Prisma.TransactionClient

/** Responsable du stock d'un emplacement : direction, stock de tous les sites, ou emplacement attribué au compte. */
export async function isStockResponsible(ctx: Pick<OpsContext, "role" | "canStock" | "seeAllStock" | "userId">, locationId: string) {
  if (ctx.role === "ADMIN") return true
  if (!ctx.canStock) return false
  if (ctx.seeAllStock) return true
  const row = await prisma.opsUserLocation.findUnique({ where: { userId_locationId: { userId: ctx.userId, locationId } } }).catch(() => null)
  return Boolean(row)
}

/** Regroupe les lignes d'un même article et écarte les quantités nulles. */
export function mergeTransferLines(lines: TransferLineInput[]) {
  const merged = new Map<string, number>()
  for (const line of lines) {
    const qty = Math.round(Number(line.qty))
    if (!line.productId || !Number.isFinite(qty) || qty <= 0) continue
    merged.set(line.productId, (merged.get(line.productId) ?? 0) + qty)
  }
  return [...merged].map(([productId, qty]) => ({ productId, qty }))
}

/** État après réception : écart si une ligne a reçu moins que l'envoyé. */
export function receptionStatus(lines: Array<{ qtySent: number; qtyReceived: number }>) {
  return lines.some((line) => line.qtyReceived < line.qtySent) ? "ECART" : "RECEIVED"
}

async function addStock(tx: Tx, productId: string, locationId: string, qty: number, reason: "TRANSFER_IN" | "TRANSFER_OUT", ref: string) {
  const row = await tx.opsStock.findUnique({ where: { productId_locationId: { productId, locationId } } })
  const onHand = (row?.onHand ?? 0) + qty
  if (onHand < 0) throw new Error("Stock insuffisant")
  await tx.opsStock.upsert({
    where: { productId_locationId: { productId, locationId } },
    update: { onHand },
    create: { productId, locationId, onHand, reserved: 0 },
  })
  await tx.opsStockMove.create({ data: { productId, locationId, qty, reason, ref } })
}

async function nextTransferNumber(tx: Tx) {
  const prefix = `TR-${new Date().getFullYear()}-`
  const last = await tx.opsTransfer.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } })
  return nextInSeries(last?.number, prefix)
}

async function loadSent(tx: Tx, id: string) {
  const transfer = await tx.opsTransfer.findUnique({ where: { id }, include: { lines: true } })
  if (!transfer) throw new Error("Bon de transfert introuvable")
  return transfer
}

export async function createTransfer(input: { fromId: string; toId: string; note?: string | null; lines: TransferLineInput[] }) {
  const ctx = await getOpsContext()
  if (!ctx.canStock && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
  if (!input.fromId || !input.toId) throw new Error("Choisissez le départ et l'arrivée")
  if (input.fromId === input.toId) throw new Error("Le départ et l'arrivée doivent être différents")
  const lines = mergeTransferLines(input.lines)
  if (!lines.length) throw new Error("Ajoutez au moins un article avec une quantité")
  if (lines.length > 80) throw new Error("80 articles au plus par bon")
  const places = await prisma.opsLocation.findMany({ where: { id: { in: [input.fromId, input.toId] } }, select: { id: true, kind: true, active: true, name: true } })
  const from = places.find((place) => place.id === input.fromId)
  const to = places.find((place) => place.id === input.toId)
  if (!from || !to || !from.active || !to.active) throw new Error("Emplacement inconnu ou inactif")
  if (from.kind === "VAN" || to.kind === "VAN") throw new Error("Une voiture se charge par un bon de sortie et se vide par l'arrêté du soir")
  if (!(await isStockResponsible(ctx, from.id))) throw new Error(`Vous n'êtes pas responsable du stock de ${from.name} : demandez qu'il vous soit attribué (Utilisateurs)`)
  const receiveNow = await isStockResponsible(ctx, to.id)

  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
      const number = await nextTransferNumber(tx)
      const products = await tx.opsProduct.findMany({ where: { id: { in: lines.map((line) => line.productId) } }, select: { id: true, name: true, costMillimes: true } })
      const stocks = await tx.opsStock.findMany({ where: { locationId: from.id, productId: { in: lines.map((line) => line.productId) } } })
      for (const line of lines) {
        const product = products.find((item) => item.id === line.productId)
        if (!product) throw new Error("Article inconnu")
        const stock = stocks.find((row) => row.productId === line.productId)
        const free = (stock?.onHand ?? 0) - (stock?.reserved ?? 0)
        if (free < line.qty) throw new Error(`Stock insuffisant à ${from.name} pour ${product.name} : ${Math.max(0, free)} pièce(s) disponible(s)`)
      }
      const transfer = await tx.opsTransfer.create({
        data: {
          number,
          fromId: from.id,
          toId: to.id,
          note: input.note?.trim().slice(0, 191) || null,
          createdByUserId: ctx.userId,
          status: receiveNow ? "RECEIVED" : "SENT",
          ...(receiveNow ? { receivedByUserId: ctx.userId, receivedAt: new Date(), receiveNote: "Reçu par l'expéditeur (responsable des deux stocks)" } : {}),
          lines: {
            create: lines.map((line) => ({
              productId: line.productId,
              qtySent: line.qty,
              qtyReceived: receiveNow ? line.qty : null,
              costMillimes: products.find((item) => item.id === line.productId)?.costMillimes ?? 0,
            })),
          },
        },
      })
      for (const line of lines) {
        await addStock(tx, line.productId, from.id, -line.qty, "TRANSFER_OUT", number)
        if (receiveNow) await addStock(tx, line.productId, to.id, line.qty, "TRANSFER_IN", number)
      }
      return { id: transfer.id, number, received: receiveNow }
    }),
  )
}

/** Réception comptée par le responsable du stock d'arrivée (quantités en pièces, par ligne). */
export async function receiveTransfer(id: string, counted: Record<string, number>, note?: string | null) {
  const ctx = await getOpsContext()
  const head = await prisma.opsTransfer.findUnique({ where: { id }, select: { toId: true, status: true } })
  if (!head) throw new Error("Bon de transfert introuvable")
  if (!(await isStockResponsible(ctx, head.toId))) throw new Error("Seul un responsable du stock d'arrivée peut valider la réception")
  return prisma.$transaction(async (tx) => {
    const transfer = await loadSent(tx, id)
    if (transfer.status !== "SENT") throw new Error("Ce bon n'est plus en transit")
    const result = transfer.lines.map((line) => {
      const raw = Math.round(Number(counted[line.id] ?? line.qtySent))
      const qtyReceived = Math.max(0, Math.min(line.qtySent, Number.isFinite(raw) ? raw : 0))
      return { line, qtyReceived }
    })
    const status = receptionStatus(result.map(({ line, qtyReceived }) => ({ qtySent: line.qtySent, qtyReceived })))
    if (status === "ECART" && !note?.trim()) throw new Error("Quantité manquante : expliquez l'écart dans la remarque")
    for (const { line, qtyReceived } of result) {
      await tx.opsTransferLine.update({ where: { id: line.id }, data: { qtyReceived } })
      if (qtyReceived > 0) await addStock(tx, line.productId, transfer.toId, qtyReceived, "TRANSFER_IN", transfer.number)
    }
    // Garde-fou : un seul passage de SENT à reçu, même si deux personnes valident en même temps.
    const { count } = await tx.opsTransfer.updateMany({
      where: { id, status: "SENT" },
      data: { status, receivedByUserId: ctx.userId, receivedAt: new Date(), receiveNote: note?.trim().slice(0, 191) || null },
    })
    if (!count) throw new Error("Ce bon vient d'être traité par quelqu'un d'autre")
    return { number: transfer.number, status }
  })
}

/** Remise au départ de tout ce qui est en transit (annulation par l'expéditeur, refus à l'arrivée). */
async function sendBack(id: string, status: "CANCELLED" | "REJECTED", userId: string, note: string | null) {
  return prisma.$transaction(async (tx) => {
    const transfer = await loadSent(tx, id)
    if (transfer.status !== "SENT") throw new Error("Ce bon n'est plus en transit")
    for (const line of transfer.lines) await addStock(tx, line.productId, transfer.fromId, line.qtySent, "TRANSFER_IN", `${status === "REJECTED" ? "REFUS" : "ANNUL"} ${transfer.number}`)
    const { count } = await tx.opsTransfer.updateMany({
      where: { id, status: "SENT" },
      data: { status, receivedByUserId: userId, receivedAt: new Date(), receiveNote: note },
    })
    if (!count) throw new Error("Ce bon vient d'être traité par quelqu'un d'autre")
    return { number: transfer.number, status }
  })
}

export async function cancelTransfer(id: string) {
  const ctx = await getOpsContext()
  const head = await prisma.opsTransfer.findUnique({ where: { id }, select: { fromId: true, createdByUserId: true } })
  if (!head) throw new Error("Bon de transfert introuvable")
  if (head.createdByUserId !== ctx.userId && !(await isStockResponsible(ctx, head.fromId))) throw new Error("Seul l'expéditeur ou un responsable du départ peut annuler")
  return sendBack(id, "CANCELLED", ctx.userId, "Annulé avant réception")
}

export async function rejectTransfer(id: string, note: string) {
  const ctx = await getOpsContext()
  const head = await prisma.opsTransfer.findUnique({ where: { id }, select: { toId: true } })
  if (!head) throw new Error("Bon de transfert introuvable")
  if (!(await isStockResponsible(ctx, head.toId))) throw new Error("Seul un responsable du stock d'arrivée peut refuser")
  if (!note.trim()) throw new Error("Indiquez la raison du refus")
  return sendBack(id, "REJECTED", ctx.userId, note.trim().slice(0, 191))
}

/** Règlement d'un écart : marchandise retrouvée (remise au départ) ou perte constatée. Direction ou finance. */
export async function settleTransfer(id: string, mode: "BACK" | "LOSS", note: string) {
  const ctx = await getOpsContext()
  if (ctx.role !== "ADMIN" && !ctx.canFinance) throw new Error("Seules la direction et la finance règlent un écart de transfert")
  if (!note.trim()) throw new Error("Expliquez le règlement de l'écart")
  return prisma.$transaction(async (tx) => {
    const transfer = await loadSent(tx, id)
    if (transfer.status !== "ECART") throw new Error("Ce bon n'a pas d'écart à régler")
    if (mode === "BACK") {
      for (const line of transfer.lines) {
        const short = line.qtySent - (line.qtyReceived ?? 0)
        if (short > 0) await addStock(tx, line.productId, transfer.fromId, short, "TRANSFER_IN", `ECART ${transfer.number}`)
      }
    }
    const { count } = await tx.opsTransfer.updateMany({
      where: { id, status: "ECART" },
      data: { status: "CLOSED", settlement: mode, settledByUserId: ctx.userId, settledAt: new Date(), settleNote: note.trim().slice(0, 191) },
    })
    if (!count) throw new Error("Cet écart vient d'être réglé par quelqu'un d'autre")
    return { number: transfer.number }
  })
}

/** Valeur d'un manque (pièces × coût du carton ÷ pièces par carton). */
export function shortValue(line: { qtySent: number; qtyReceived: number | null; costMillimes: number }, perCarton: number) {
  const short = Math.max(0, line.qtySent - (line.qtyReceived ?? line.qtySent))
  return Math.round((short * line.costMillimes) / Math.max(1, perCarton))
}
