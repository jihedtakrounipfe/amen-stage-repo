import { randomInt } from "node:crypto"
import type { OpsActivity } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { OPS_ACCOUNTS } from "@/lib/ops/config"
import { monthKey } from "@/lib/ops/service"
import { valueOf } from "@/lib/ops/packaging"
import { nextInSeries, withNumberRetry } from "@/lib/ops/numbering"
import { canDecideOwn, decisionsFor, inventorySummary, lineGap, pickSample, scopeLabel, INVENTORY_SCOPES, type InventoryDecision } from "@/lib/ops/inventory-math"

/** Comptes des écarts d'inventaire (à valider par le comptable). Valeur au prix de revient. */
export const INVENTORY_ACCOUNTS = {
  /** Variation des stocks de marchandises. */
  variation: "603",
  /** Manquant pris en perte. */
  loss: "658",
  /** Surplus gardé en produit. */
  income: "758",
  /** Manquant retenu au vendeur. */
  staff: OPS_ACCOUNTS.staff,
} as const

function assertCount(ctx: OpsContext) {
  if (!ctx.canInventory) throw new Error("Réservé aux contrôleurs (droit « Faire un inventaire »)")
}

/** Emplacements contrôlables : tous avec « Tout le stock », sinon ceux attribués. */
export function inventoryLocationWhere(ctx: OpsContext) {
  return ctx.seeAllStock || ctx.role === "ADMIN" ? { active: true } : { active: true, id: { in: ctx.locationIds } }
}

async function assertLocation(ctx: OpsContext, locationId: string) {
  const location = await prisma.opsLocation.findFirst({ where: { id: locationId, ...inventoryLocationWhere(ctx) } })
  if (!location) throw new Error("Emplacement introuvable ou non autorisé")
  return location
}

/** Lancer un inventaire : la liste des articles et le stock de départ sont figés maintenant. */
export async function createInventory(input: { locationId: string; scope: string; count?: number; productIds?: string[]; activity?: string | null; blind: boolean; note?: string | null }) {
  const ctx = await getOpsContext()
  assertCount(ctx)
  if (!INVENTORY_SCOPES.some((item) => item.value === input.scope)) throw new Error("Choisissez le type d’inventaire")
  const location = await assertLocation(ctx, input.locationId)
  const since = new Date(Date.now() - 30 * 86_400_000)
  const [products, stocks, sold] = await Promise.all([
    prisma.opsProduct.findMany({
      where: { active: true, ...(ctx.activities.length ? { activity: { in: ctx.activities as OpsActivity[] } } : {}) },
      select: { id: true, activity: true, sellMillimes: true, costMillimes: true, unitsPerCarton: true },
    }),
    prisma.opsStock.findMany({ where: { locationId: location.id }, select: { productId: true, onHand: true } }),
    prisma.opsStockMove.groupBy({ by: ["productId"], where: { locationId: location.id, reason: "SALE", createdAt: { gte: since } }, _sum: { qty: true } }),
  ])
  const onHand = new Map(stocks.map((row) => [row.productId, row.onHand]))
  const soldBy = new Map(sold.map((row) => [row.productId, Math.abs(Math.min(0, row._sum.qty ?? 0))]))
  const ids = pickSample(
    products.map((product) => ({
      productId: product.id,
      onHand: onHand.get(product.id) ?? 0,
      sellMillimes: product.sellMillimes,
      unitsPerCarton: product.unitsPerCarton,
      sold30: soldBy.get(product.id) ?? 0,
      activity: product.activity,
    })),
    input.scope,
    // Tirage côté serveur, imprévisible : le contrôleur ne peut pas choisir sa liste.
    { count: input.count, productIds: input.productIds, activity: input.activity, random: () => randomInt(0, 1_000_000) / 1_000_000 },
  )
  if (!ids.length) throw new Error(input.scope === "PICK" ? "Cochez au moins un article" : "Aucun article à compter avec ce choix à cet emplacement")
  const byId = new Map(products.map((product) => [product.id, product]))
  const sortie = location.kind === "VAN" ? await prisma.opsSortie.findFirst({ where: { vanId: location.id, status: "ISSUED" }, orderBy: { createdAt: "desc" } }) : null
  const sellerUserId = location.kind === "VAN" ? (sortie?.sellerUserId ?? location.sellerUserId) : null
  const label =
    input.scope === "FULL" || input.scope === "PICK"
      ? scopeLabel(input.scope)
      : input.scope === "ACTIVITY"
        ? `Activité ${input.activity ?? ""}`.trim()
        : `${scopeLabel(input.scope)} · ${ids.length} article(s)`
  const prefix = `INV-${new Date().getFullYear()}-`
  const inventory = await withNumberRetry(async () => {
    const last = await prisma.opsInventory.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } })
    return prisma.opsInventory.create({
      data: {
        number: nextInSeries(last?.number, prefix),
        locationId: location.id,
        scope: input.scope,
        scopeLabel: label,
        blind: input.blind,
        sellerUserId,
        sortieId: sortie?.id ?? null,
        note: input.note?.trim().slice(0, 500) || null,
        createdBy: ctx.userId,
        lines: {
          create: ids.map((productId) => {
            const product = byId.get(productId)!
            return { productId, startQty: onHand.get(productId) ?? 0, unitsPerCarton: product.unitsPerCarton, costMillimes: product.costMillimes, sellMillimes: product.sellMillimes }
          }),
        },
      },
    })
  })
  const { audit } = await import("@/lib/ops/grants")
  await audit(ctx.userId, "INVENTAIRE_LANCE", inventory.id, { numero: inventory.number, emplacement: location.name, type: label, articles: ids.length, aveugle: input.blind })
  return inventory
}

/**
 * Saisie du comptage (plusieurs contrôleurs possibles). Pour chaque ligne comptée, on note le stock du moment :
 * les ventes faites pendant le comptage sont ainsi déduites et ne faussent pas l'écart.
 * `finish` termine le comptage : toutes les lignes doivent être comptées.
 */
export async function saveInventoryCounts(input: { id: string; counts: Array<{ productId: string; qty: number; note?: string | null }>; finish?: boolean }) {
  const ctx = await getOpsContext()
  assertCount(ctx)
  const inventory = await prisma.opsInventory.findUnique({ where: { id: input.id }, include: { lines: true } })
  if (!inventory) throw new Error("Inventaire introuvable")
  if (inventory.status !== "COUNTING") throw new Error("Le comptage de cet inventaire est terminé")
  await assertLocation(ctx, inventory.locationId)
  const stocks = await prisma.opsStock.findMany({ where: { locationId: inventory.locationId, productId: { in: input.counts.map((row) => row.productId) } } })
  const stockOf = (productId: string) => stocks.find((row) => row.productId === productId)?.onHand ?? 0
  const now = new Date()
  await prisma.$transaction(async (tx) => {
    for (const count of input.counts) {
      const qty = Math.round(count.qty)
      if (!Number.isFinite(qty) || qty < 0) throw new Error("Quantité comptée invalide")
      const note = count.note?.trim().slice(0, 300) || null
      const line = inventory.lines.find((row) => row.productId === count.productId)
      if (line) {
        const changed = line.countedQty !== qty || line.expectedQty == null
        await tx.opsInventoryLine.update({
          where: { id: line.id },
          data: changed ? { countedQty: qty, expectedQty: stockOf(line.productId), countedBy: ctx.userId, countedAt: now, note } : { note },
        })
      } else {
        // Article trouvé sur place mais absent de la liste.
        const product = await tx.opsProduct.findUnique({ where: { id: count.productId }, select: { unitsPerCarton: true, costMillimes: true, sellMillimes: true } })
        if (!product) throw new Error("Article introuvable")
        const current = stockOf(count.productId)
        await tx.opsInventoryLine.create({
          data: {
            inventoryId: inventory.id,
            productId: count.productId,
            startQty: current,
            expectedQty: current,
            countedQty: qty,
            countedBy: ctx.userId,
            countedAt: now,
            note,
            added: true,
            unitsPerCarton: product.unitsPerCarton,
            costMillimes: product.costMillimes,
            sellMillimes: product.sellMillimes,
          },
        })
      }
    }
  })
  if (!input.finish) return { finished: false }
  const lines = await prisma.opsInventoryLine.findMany({ where: { inventoryId: inventory.id } })
  const missing = lines.filter((line) => line.countedQty == null).length
  if (missing) throw new Error(`${missing} article(s) pas encore compté(s). Tapez 0 si l’article est absent.`)
  const summary = inventorySummary(lines)
  const exact = summary.shortUnits === 0 && summary.overUnits === 0
  await prisma.opsInventory.update({
    where: { id: inventory.id },
    data: exact ? { status: "CLOSED", countedAt: now, countedBy: ctx.userId, closedAt: now } : { status: "COUNTED", countedAt: now, countedBy: ctx.userId },
  })
  const { audit } = await import("@/lib/ops/grants")
  await audit(ctx.userId, "INVENTAIRE_COMPTE", inventory.id, {
    numero: inventory.number,
    justesse: summary.accuracy,
    manquants: summary.shortUnits,
    surplus: summary.overUnits,
    valeurManquante: summary.shortSell,
  })
  return { finished: true, exact }
}

/**
 * Décision sur les écarts (droit séparé « Valider les ajustements de stock »).
 * Chaque ligne en écart : ajuster (vendeur ou société) ou simple constat. Les ajustements corrigent le stock,
 * sont écrits en comptabilité au prix de revient et au Journal sensible.
 */
export async function decideInventory(input: { id: string; decisions: Record<string, string>; note?: string | null }) {
  const ctx = await getOpsContext()
  if (!ctx.canInventoryAdjust) throw new Error("Réservé à la direction (droit « Valider les ajustements de stock »)")
  const inventory = await prisma.opsInventory.findUnique({ where: { id: input.id }, include: { lines: { include: { product: { select: { name: true } } } }, location: true } })
  if (!inventory) throw new Error("Inventaire introuvable")
  if (inventory.status !== "COUNTED") throw new Error(inventory.status === "COUNTING" ? "Le comptage n’est pas terminé" : "Inventaire déjà décidé")
  if (!canDecideOwn({ userId: ctx.userId, role: ctx.role, counters: [inventory.countedBy, ...inventory.lines.map((line) => line.countedBy)] })) {
    throw new Error("Vous avez compté cet inventaire : un autre responsable doit valider l’ajustement")
  }
  const gaps = inventory.lines.map((line) => ({ line, gap: lineGap(line) ?? 0 })).filter((row) => row.gap !== 0)
  const hasSeller = Boolean(inventory.sellerUserId)
  for (const { line, gap } of gaps) {
    const decision = input.decisions[line.id]
    if (!decision) throw new Error(`Choisissez une décision pour « ${line.product.name} »`)
    if (!decisionsFor(gap, hasSeller).includes(decision as InventoryDecision)) throw new Error(`Décision impossible pour « ${line.product.name} »`)
  }
  const month = monthKey()
  const now = new Date()
  const totals = { adjustedUnits: 0, sellerCost: 0, lossCost: 0, incomeCost: 0, kept: 0 }
  await prisma.$transaction(async (tx) => {
    for (const { line, gap } of gaps) {
      const decision = input.decisions[line.id] as InventoryDecision
      if (decision !== "NONE") {
        const key = { productId_locationId: { productId: line.productId, locationId: inventory.locationId } }
        const stock = await tx.opsStock.findUnique({ where: key })
        const onHand = Math.max(0, (stock?.onHand ?? 0) + gap)
        await tx.opsStock.upsert({ where: key, update: { onHand }, create: { productId: line.productId, locationId: inventory.locationId, onHand, reserved: 0 } })
        await tx.opsStockMove.create({ data: { productId: line.productId, locationId: inventory.locationId, qty: gap, reason: "ADJUST", ref: inventory.number } })
        totals.adjustedUnits += Math.abs(gap)
        const value = valueOf(Math.abs(gap), line.costMillimes, { unitsPerCarton: line.unitsPerCarton })
        if (value > 0) {
          const label = `Inventaire ${inventory.number} · ${line.product.name}`
          if (gap < 0) {
            const account = decision === "SELLER" ? INVENTORY_ACCOUNTS.staff : INVENTORY_ACCOUNTS.loss
            if (decision === "SELLER") totals.sellerCost += value
            else totals.lossCost += value
            await tx.opsLedgerLine.createMany({
              data: [
                { month, account, label: decision === "SELLER" ? `${label} (manquant retenu au vendeur)` : `${label} (manquant)`, debitMillimes: value, creditMillimes: 0, ref: inventory.id },
                { month, account: INVENTORY_ACCOUNTS.variation, label, debitMillimes: 0, creditMillimes: value, ref: inventory.id },
              ],
            })
          } else {
            totals.incomeCost += value
            await tx.opsLedgerLine.createMany({
              data: [
                { month, account: INVENTORY_ACCOUNTS.variation, label, debitMillimes: value, creditMillimes: 0, ref: inventory.id },
                { month, account: INVENTORY_ACCOUNTS.income, label: `${label} (surplus)`, debitMillimes: 0, creditMillimes: value, ref: inventory.id },
              ],
            })
          }
        }
      } else {
        totals.kept += 1
      }
      await tx.opsInventoryLine.update({ where: { id: line.id }, data: { decision, decidedBy: ctx.userId, decidedAt: now } })
    }
    const extra = input.note?.trim().slice(0, 300)
    await tx.opsInventory.update({
      where: { id: inventory.id },
      data: { status: "CLOSED", closedAt: now, closedBy: ctx.userId, ...(extra ? { note: [inventory.note, `Décision : ${extra}`].filter(Boolean).join(" · ").slice(0, 500) } : {}) },
    })
  })
  const { audit } = await import("@/lib/ops/grants")
  await audit(ctx.userId, "INVENTAIRE_AJUSTEMENT", inventory.id, {
    numero: inventory.number,
    emplacement: inventory.location.name,
    vendeur: inventory.sellerUserId,
    piecesAjustees: totals.adjustedUnits,
    retenueVendeur: totals.sellerCost,
    perte: totals.lossCost,
    produit: totals.incomeCost,
    constats: totals.kept,
    note: input.note || null,
  })
  return totals
}

/** Annuler un inventaire pas encore décidé (lancé par erreur, mauvais emplacement…). */
export async function cancelInventory(input: { id: string; reason: string }) {
  const ctx = await getOpsContext()
  const reason = input.reason.trim().slice(0, 500)
  if (!reason) throw new Error("Indiquez le motif de l’annulation")
  const inventory = await prisma.opsInventory.findUnique({ where: { id: input.id } })
  if (!inventory) throw new Error("Inventaire introuvable")
  if (inventory.status === "CLOSED" || inventory.status === "CANCELLED") throw new Error("Inventaire déjà terminé")
  if (inventory.createdBy !== ctx.userId && !ctx.canInventoryAdjust) throw new Error("Seul celui qui l’a lancé ou la direction peut l’annuler")
  await prisma.opsInventory.update({ where: { id: inventory.id }, data: { status: "CANCELLED", closedAt: new Date(), closedBy: ctx.userId, cancelReason: reason } })
  const { audit } = await import("@/lib/ops/grants")
  await audit(ctx.userId, "INVENTAIRE_ANNULE", inventory.id, { numero: inventory.number, motif: reason })
}
