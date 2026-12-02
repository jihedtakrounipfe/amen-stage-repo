import { tnDayRange } from "@/lib/ops/live"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { OPS_ACCOUNTS } from "@/lib/ops/config"
import { monthKey } from "@/lib/ops/service"
import { purchaseDebt, purchaseOpen, purchaseStatus, settleSlice } from "@/lib/ops/ras"
import { returnFromVan, transferToVan } from "@/lib/ops/stock"
import { certificateNumber } from "@/lib/ops/withholding"
import { valueOf } from "@/lib/ops/packaging"
import { nextInSeries, withNumberRetry } from "@/lib/ops/numbering"

export async function nextSortieNumber(tx: { opsSortie: { findFirst: (args: { where: { number: { startsWith: string } }; orderBy: { number: "desc" }; select: { number: true } }) => Promise<{ number: string } | null> } }) {
  const prefix = `BS-${new Date().getFullYear()}-`
  const last = await tx.opsSortie.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } })
  return nextInSeries(last?.number, prefix)
}

export async function createSortie(input: {
  vanId: string
  depotId: string
  tourId?: string | null
  note?: string | null
  lines: Array<{ productId: string; qty: number }>
}) {
  const ctx = await getOpsContext()
  if (!ctx.canVanLoad) throw new Error("Le chargement de la voiture est fait par le magasin")
  // Un même article saisi deux fois est additionné.
  const merged = new Map<string, number>()
  for (const line of input.lines) {
    const qty = Math.round(line.qty)
    if (line.productId && qty > 0) merged.set(line.productId, (merged.get(line.productId) ?? 0) + qty)
  }
  const lines = [...merged.entries()].map(([productId, qty]) => ({ productId, qty }))
  if (!lines.length) throw new Error("Indiquez au moins une quantité")
  if (lines.length > 300) throw new Error("Trop d'articles sur un seul bon")
  await assertVanAccess(ctx, input.vanId, input.depotId)
  const names = new Map(
    (await prisma.opsProduct.findMany({ where: { id: { in: lines.map((line) => line.productId) } }, select: { id: true, name: true } })).map((row) => [row.id, row.name]),
  )

  const owner = await sortieOwner(ctx, input.vanId)
  const open = await prisma.opsSortie.findFirst({ where: { vanId: input.vanId, status: "ISSUED" }, orderBy: { createdAt: "desc" }, include: { lines: true } })
  if (open && open.sellerUserId !== owner) {
    const owner = await prisma.user.findUnique({ where: { id: open.sellerUserId }, select: { name: true, email: true } })
    throw new Error(`Cette voiture a un bon ouvert au nom de ${owner?.name || owner?.email || "un autre vendeur"} (${open.number}) : faites d’abord la relève (« Prendre la voiture »).`)
  }

  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
    // Recharge dans la journée : on complète le bon ouvert (un seul bon par voiture, un seul arrêté).
    const number = open ? open.number : await nextSortieNumber(tx)
    const created = []
    for (const line of lines) {
      const [depot, van] = await Promise.all([
        tx.opsStock.findUnique({ where: { productId_locationId: { productId: line.productId, locationId: input.depotId } } }),
        tx.opsStock.findUnique({ where: { productId_locationId: { productId: line.productId, locationId: input.vanId } } }),
      ])
      const opening = van?.onHand ?? 0
      const free = (depot?.onHand ?? 0) - (depot?.reserved ?? 0)
      if (free < line.qty) {
        throw new Error(`Stock dépôt insuffisant pour ${names.get(line.productId) ?? "un article"} : ${Math.max(0, free)} disponible(s), ${line.qty} demandé(s)`)
      }
      const next = transferToVan(
        { onHand: depot?.onHand ?? 0, reserved: depot?.reserved ?? 0 },
        { onHand: opening, reserved: van?.reserved ?? 0 },
        line.qty,
      )
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId: line.productId, locationId: input.depotId } },
        update: next.depot,
        create: { productId: line.productId, locationId: input.depotId, ...next.depot },
      })
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId: line.productId, locationId: input.vanId } },
        update: next.van,
        create: { productId: line.productId, locationId: input.vanId, ...next.van },
      })
      await tx.opsStockMove.createMany({
        data: [
          { productId: line.productId, locationId: input.depotId, qty: -line.qty, reason: "TRANSFER_OUT", ref: number },
          { productId: line.productId, locationId: input.vanId, qty: line.qty, reason: "TRANSFER_IN", ref: number },
        ],
      })
      created.push({ productId: line.productId, openingQty: opening, qtyOut: line.qty })
    }
    if (open) {
      for (const line of created) {
        const existing = open.lines.find((row) => row.productId === line.productId)
        if (existing) {
          await tx.opsSortieLine.update({ where: { id: existing.id }, data: { qtyOut: { increment: line.qtyOut } } })
          continue
        }
        // Article ajouté en cours de journée : stock d'ouverture reconstitué (stock d'avant + déjà vendu, donné, rendu depuis le bon).
        const since = await tx.opsStockMove.findMany({
          where: { locationId: input.vanId, productId: line.productId, createdAt: { gte: open.createdAt }, reason: { in: ["SALE", "FREE_ISSUE", "TRANSFER_OUT"] } },
          select: { qty: true },
        })
        const gone = since.reduce((sum, move) => sum - move.qty, 0)
        await tx.opsSortieLine.create({ data: { sortieId: open.id, productId: line.productId, openingQty: line.openingQty + gone, qtyOut: line.qtyOut } })
      }
      return tx.opsSortie.findUniqueOrThrow({ where: { id: open.id }, include: { lines: true } })
    }
    return tx.opsSortie.create({
      data: {
        number,
        sellerUserId: owner,
        vanId: input.vanId,
        depotId: input.depotId,
        tourId: input.tourId || (await todayTourOf(owner, input.vanId)),
        note: input.note || null,
        lines: { create: created },
      },
      include: { lines: true },
    })
  }))
}

/**
 * Vendeur au nom duquel est le bon de chargement : soi-même, sauf quand le magasin charge la voiture d'un vendeur
 * (celui de la tournée du jour sur cette voiture, sinon celui qui l'a prise aujourd'hui, sinon son titulaire).
 */
async function sortieOwner(ctx: { userId: string; canStock: boolean; role: string }, vanId: string) {
  if (!ctx.canStock && ctx.role !== "ADMIN") return ctx.userId
  const today = tnDayRange()
  const [tour, dayVan, van] = await Promise.all([
    prisma.opsTour.findFirst({ where: { locationId: vanId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" } }, orderBy: { createdAt: "desc" }, select: { sellerUserId: true } }),
    prisma.opsDayVan.findFirst({ where: { locationId: vanId }, orderBy: { updatedAt: "desc" }, select: { userId: true } }).catch(() => null),
    prisma.opsLocation.findUnique({ where: { id: vanId }, select: { sellerUserId: true } }),
  ])
  return tour?.sellerUserId || van?.sellerUserId || dayVan?.userId || ctx.userId
}

async function todayTourOf(sellerUserId: string, vanId: string) {
  const today = tnDayRange()
  const tour = await prisma.opsTour.findFirst({
    where: { sellerUserId, locationId: vanId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  })
  return tour?.id ?? null
}

/** `system` : arrêté automatique (changement de voiture en panne), sans contrôle du droit de chargement. */
export async function closeSortie(sortieId: string, counted: Record<string, number>, options: { system?: boolean } = {}) {
  const ctx = await getOpsContext()
  if (!options.system && !ctx.canVanLoad) throw new Error("L'arrêté de la voiture est fait par le magasin")
  return prisma.$transaction(async (tx) => {
    const sortie = await tx.opsSortie.findUnique({
      where: { id: sortieId },
      include: { lines: { include: { product: true } } },
    })
    if (!sortie) throw new Error("Bon de sortie introuvable")
    if (sortie.status === "CLOSED") throw new Error("Bon déjà arrêté")
    const seesVan = ctx.seeAllStock || ctx.role === "ADMIN" || ctx.locationIds.includes(sortie.vanId)
    if (sortie.sellerUserId !== ctx.userId && !seesVan) {
      throw new Error("Droit insuffisant")
    }
    let gapMillimes = 0
    for (const line of sortie.lines) {
      const moves = await tx.opsStockMove.findMany({
        where: { locationId: sortie.vanId, productId: line.productId, createdAt: { gte: sortie.createdAt } },
      })
      const sum = (reason: string) =>
        moves.filter((move) => move.reason === reason).reduce((total, move) => total + move.qty, 0)
      const qtySold = Math.abs(Math.min(0, sum("SALE")))
      const qtyFree = Math.abs(Math.min(0, sum("FREE_ISSUE")))
      const qtyBack = Math.abs(Math.min(0, sum("TRANSFER_OUT")))
      const expected = line.openingQty + line.qtyOut - qtySold - qtyFree - qtyBack
      const qtyCounted = Number.isFinite(counted[line.productId]) ? Math.round(counted[line.productId]) : expected
      const qtyMissing = expected - qtyCounted
      if (qtyMissing !== 0) {
        const stock = await tx.opsStock.findUnique({
          where: { productId_locationId: { productId: line.productId, locationId: sortie.vanId } },
        })
        const onHand = Math.max(0, (stock?.onHand ?? 0) - qtyMissing)
        await tx.opsStock.upsert({
          where: { productId_locationId: { productId: line.productId, locationId: sortie.vanId } },
          update: { onHand },
          create: { productId: line.productId, locationId: sortie.vanId, onHand, reserved: 0 },
        })
        await tx.opsStockMove.create({
          data: {
            productId: line.productId,
            locationId: sortie.vanId,
            qty: -qtyMissing,
            reason: "ADJUST",
            ref: sortie.number,
          },
        })
        gapMillimes += valueOf(qtyMissing, line.product.costMillimes, line.product)
      }
      await tx.opsSortieLine.update({
        where: { id: line.id },
        data: { qtySold, qtyFree, qtyBack, qtyCounted, qtyMissing },
      })
    }
    return tx.opsSortie.update({
      where: { id: sortie.id },
      data: { status: "CLOSED", closedAt: new Date(), gapMillimes },
    })
  })
}

/**
 * Sans le droit « Tout le stock », on ne touche qu'aux emplacements attribués :
 * ses voitures (ou une voiture non attribuée) et les dépôts autorisés.
 */
async function assertVanAccess(ctx: { seeAllStock: boolean; locationIds: string[]; role: string; userId: string }, vanId: string, depotId?: string) {
  if (ctx.seeAllStock || ctx.role === "ADMIN") return
  const van = await prisma.opsLocation.findUnique({ where: { id: vanId }, select: { kind: true, sellerUserId: true } })
  if (!van || van.kind !== "VAN") throw new Error("Voiture introuvable")
  const mine = ctx.locationIds.includes(vanId) || !van.sellerUserId
  if (!mine) throw new Error("Cette voiture n'est pas la vôtre")
  if (depotId && !ctx.locationIds.includes(depotId)) throw new Error("Ce dépôt ne vous est pas attribué")
}

/** Retour au dépôt de plusieurs articles en une fois (tout ou rien). */
export async function returnVanStockLines(input: { vanId: string; depotId: string; lines: Array<{ productId: string; qty: number }> }) {
  const ctx = await getOpsContext()
  if (!ctx.canVanLoad) throw new Error("Le retour au dépôt est fait par le magasin")
  await assertVanAccess(ctx, input.vanId, input.depotId)
  const merged = new Map<string, number>()
  for (const line of input.lines) {
    const qty = Math.round(line.qty)
    if (line.productId && qty > 0) merged.set(line.productId, (merged.get(line.productId) ?? 0) + qty)
  }
  if (!merged.size) throw new Error("Indiquez au moins une quantité à rendre")
  const ref = `RET-${new Date().toISOString().slice(0, 10)}`
  return prisma.$transaction(async (tx) => {
    for (const [productId, qty] of merged) {
      const [van, depot, product] = await Promise.all([
        tx.opsStock.findUnique({ where: { productId_locationId: { productId, locationId: input.vanId } } }),
        tx.opsStock.findUnique({ where: { productId_locationId: { productId, locationId: input.depotId } } }),
        tx.opsProduct.findUnique({ where: { id: productId }, select: { name: true } }),
      ])
      const free = (van?.onHand ?? 0) - (van?.reserved ?? 0)
      if (free < qty) throw new Error(`Pas assez de ${product?.name ?? "cet article"} dans la voiture : ${Math.max(0, free)} disponible(s)`)
      const next = returnFromVan(
        { onHand: depot?.onHand ?? 0, reserved: depot?.reserved ?? 0 },
        { onHand: van?.onHand ?? 0, reserved: van?.reserved ?? 0 },
        qty,
      )
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId, locationId: input.vanId } },
        update: next.van,
        create: { productId, locationId: input.vanId, ...next.van },
      })
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId, locationId: input.depotId } },
        update: next.depot,
        create: { productId, locationId: input.depotId, ...next.depot },
      })
      await tx.opsStockMove.createMany({
        data: [
          { productId, locationId: input.vanId, qty: -qty, reason: "TRANSFER_OUT", ref },
          { productId, locationId: input.depotId, qty, reason: "TRANSFER_IN", ref },
        ],
      })
    }
    return merged.size
  })
}

export async function returnVanStock(input: { productId: string; vanId: string; depotId: string; qty: number }) {
  const ctx = await getOpsContext()
  if (!ctx.canVanLoad) throw new Error("Le retour au dépôt est fait par le magasin")
  await assertVanAccess(ctx, input.vanId, input.depotId)
  const qty = Math.round(input.qty)
  return prisma.$transaction(async (tx) => {
    const [van, depot] = await Promise.all([
      tx.opsStock.findUnique({ where: { productId_locationId: { productId: input.productId, locationId: input.vanId } } }),
      tx.opsStock.findUnique({ where: { productId_locationId: { productId: input.productId, locationId: input.depotId } } }),
    ])
    const next = returnFromVan(
      { onHand: depot?.onHand ?? 0, reserved: depot?.reserved ?? 0 },
      { onHand: van?.onHand ?? 0, reserved: van?.reserved ?? 0 },
      qty,
    )
    await tx.opsStock.upsert({
      where: { productId_locationId: { productId: input.productId, locationId: input.vanId } },
      update: next.van,
      create: { productId: input.productId, locationId: input.vanId, ...next.van },
    })
    await tx.opsStock.upsert({
      where: { productId_locationId: { productId: input.productId, locationId: input.depotId } },
      update: next.depot,
      create: { productId: input.productId, locationId: input.depotId, ...next.depot },
    })
    await tx.opsStockMove.createMany({
      data: [
        { productId: input.productId, locationId: input.vanId, qty: -qty, reason: "TRANSFER_OUT" },
        { productId: input.productId, locationId: input.depotId, qty, reason: "TRANSFER_IN" },
      ],
    })
  })
}

export async function recordCashMove(input: {
  kind: "FLOAT" | "REMITTANCE" | "BANK_DEPOSIT" | "PETTY"
  amountMillimes: number
  sellerUserId?: string | null
  reference?: string | null
  note?: string | null
}) {
  const ctx = await getOpsContext()
  const amount = Math.round(input.amountMillimes)
  if (amount <= 0) throw new Error("Montant invalide")
  const sellerUserId = input.sellerUserId || ctx.userId
  const ownSellerMove = input.kind === "REMITTANCE" || input.kind === "FLOAT" || input.kind === "PETTY"
  // Versement et fond de caisse : comptés et enregistrés par la caisse, jamais déclarés par le vendeur lui-même.
  if ((input.kind === "REMITTANCE" || input.kind === "FLOAT") && !ctx.canCash && ctx.role !== "ADMIN") {
    throw new Error("Le versement est enregistré par le caissier, qui compte l'argent")
  }
  if (input.kind === "BANK_DEPOSIT") {
    if (!ctx.canFinance && !ctx.keys.includes("amen:ops:cash") && ctx.role !== "ADMIN") {
      throw new Error("Seul la caisse peut déposer en banque")
    }
  } else if (sellerUserId !== ctx.userId && !ctx.canFinance && !ctx.keys.includes("amen:ops:cash") && ctx.role !== "ADMIN") {
    throw new Error("Droit insuffisant")
  } else if (!ownSellerMove && !ctx.canSell && !ctx.canFinance) {
    throw new Error("Droit insuffisant")
  }
  if (!ctx.canSell && !ctx.canFinance && !ctx.keys.includes("amen:ops:cash") && ctx.role !== "ADMIN") {
    throw new Error("Droit insuffisant")
  }

  const sellerPocket = input.kind === "PETTY" && input.sellerUserId
  const lines =
    input.kind === "FLOAT"
      ? [
          { account: OPS_ACCOUNTS.sellerCash, label: "Fond de caisse vendeur", debitMillimes: amount, creditMillimes: 0 },
          { account: OPS_ACCOUNTS.cash, label: "Sortie caisse société", debitMillimes: 0, creditMillimes: amount },
        ]
      : input.kind === "REMITTANCE"
        ? [
            { account: OPS_ACCOUNTS.cash, label: "Versement vendeur", debitMillimes: amount, creditMillimes: 0 },
            { account: OPS_ACCOUNTS.sellerCash, label: "Caisse vendeur", debitMillimes: 0, creditMillimes: amount },
          ]
        : input.kind === "BANK_DEPOSIT"
          ? [
              { account: OPS_ACCOUNTS.bank, label: "Dépôt banque", debitMillimes: amount, creditMillimes: 0 },
              { account: OPS_ACCOUNTS.cash, label: "Caisse société", debitMillimes: 0, creditMillimes: amount },
            ]
          : [
              { account: "627", label: input.note || "Dépense de caisse", debitMillimes: amount, creditMillimes: 0 },
              {
                account: sellerPocket ? OPS_ACCOUNTS.sellerCash : OPS_ACCOUNTS.cash,
                label: "Règlement caisse",
                debitMillimes: 0,
                creditMillimes: amount,
              },
            ]

  return prisma.$transaction(async (tx) => {
    const move = await tx.opsCashMove.create({
      data: {
        kind: input.kind,
        amountMillimes: amount,
        sellerUserId: input.kind === "BANK_DEPOSIT" ? null : sellerUserId,
        reference: input.reference || null,
        note: input.note || null,
        createdBy: ctx.userId,
      },
    })
    await tx.opsLedgerLine.createMany({
      data: lines.map((line) => ({
        month: monthKey(),
        account: line.account,
        label: line.label,
        debitMillimes: line.debitMillimes,
        creditMillimes: line.creditMillimes,
        ref: move.id,
      })),
    })
    return move
  })
}

export async function paySupplierPurchase(input: {
  purchaseId: string
  grossMillimes: number
  applyRas: boolean
  method: string
  reference?: string | null
}) {
  const ctx = await getOpsContext()
  if (!ctx.canPurchases && !ctx.canFinance) throw new Error("Droit insuffisant")
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.opsPurchase.findUnique({ where: { id: input.purchaseId } })
    if (!purchase) throw new Error("Achat introuvable")
    const slice = settleSlice(purchase, input.grossMillimes, input.applyRas && purchase.rasBp > 0)
    if (slice.gross <= 0) throw new Error("Rien à régler")
    const paidMillimes = purchase.paidMillimes + slice.net
    const rasMillimes = purchase.rasMillimes + slice.ras
    const open = purchaseOpen({ ...purchase, paidMillimes, rasMillimes })
    // Chaque retenue donne un certificat numéroté à remettre au fournisseur (RS-2026-0001…).
    let rasCertificate: string | null = null
    if (slice.ras > 0) {
      const year = new Date().getFullYear()
      const count = await tx.opsSupplierPayment.count({ where: { rasCertificate: { startsWith: `RS-${year}-` } } })
      rasCertificate = certificateNumber(year, count + 1)
    }
    await tx.opsSupplierPayment.create({
      data: {
        purchaseId: purchase.id,
        amountMillimes: slice.net,
        rasMillimes: slice.ras,
        rasCertificate,
        method: input.method || "TRANSFER",
        reference: input.reference || null,
        createdBy: ctx.userId,
      },
    })
    const account = input.method === "CASH" ? OPS_ACCOUNTS.cash : OPS_ACCOUNTS.bank
    const ledger: Array<{ account: string; label: string; debitMillimes: number; creditMillimes: number }> = [
      { account: OPS_ACCOUNTS.suppliers, label: "Règlement fournisseur", debitMillimes: slice.gross, creditMillimes: 0 },
      { account, label: "Paiement net", debitMillimes: 0, creditMillimes: slice.net },
    ]
    if (slice.ras > 0) {
      ledger.push({
        account: OPS_ACCOUNTS.withholding,
        label: "Retenue à la source",
        debitMillimes: 0,
        creditMillimes: slice.ras,
      })
    }
    await tx.opsLedgerLine.createMany({
      data: ledger.map((line) => ({
        month: monthKey(),
        activity: purchase.activity,
        account: line.account,
        label: line.label,
        debitMillimes: line.debitMillimes,
        creditMillimes: line.creditMillimes,
        ref: purchase.number,
      })),
    })
    return tx.opsPurchase.update({
      where: { id: purchase.id },
      data: {
        paidMillimes,
        rasMillimes,
        status: purchaseStatus(open, purchaseDebt(purchase)),
      },
    })
  })
}

/**
 * Relève de la voiture : un vendeur prend une voiture utilisée par un autre (séance 2, absence…).
 * Le bon ouvert de l'autre vendeur est arrêté avec le comptage fait ensemble (les écarts restent à son nom),
 * puis un bon de reprise est ouvert au nom du nouveau vendeur sur le stock de la voiture, sans passer par le dépôt.
 */
export async function takeOverVan(
  input: { vanId: string; counted: Record<string, number> },
  /** `asIs` : au démarrage de la tournée, le vendeur reprend le stock de la voiture tel qu'il est (sans comptage). */
  options: { asIs?: boolean } = {},
) {
  const ctx = await getOpsContext()
  if (!ctx.canSell || (!options.asIs && !ctx.canVanLoad)) throw new Error("La relève de la voiture se fait avec le magasin")
  await assertVanAccess(ctx, input.vanId)
  const open = await prisma.opsSortie.findFirst({ where: { vanId: input.vanId, status: "ISSUED" }, orderBy: { createdAt: "desc" } })
  if (open && open.sellerUserId === ctx.userId) throw new Error("Cette voiture est déjà à votre nom")
  if (open) {
    // Reprise « telle quelle » : ce qui est dans la voiture est compté comme présent (pas d'écart pour le précédent).
    const counted = options.asIs
      ? Object.fromEntries((await prisma.opsStock.findMany({ where: { locationId: input.vanId }, select: { productId: true, onHand: true } })).map((row) => [row.productId, row.onHand]))
      : input.counted
    await closeSortie(open.id, counted, { system: options.asIs })
  }
  const depot =
    (open ? await prisma.opsLocation.findUnique({ where: { id: open.depotId } }) : null) ??
    (await prisma.opsLocation.findFirst({ where: { kind: "DEPOT", active: true, ...(ctx.seeAllStock ? {} : { id: { in: ctx.locationIds } }) }, orderBy: { name: "asc" } })) ??
    (await prisma.opsLocation.findFirst({ where: { kind: "DEPOT", active: true }, orderBy: { name: "asc" } }))
  if (!depot) throw new Error("Aucun dépôt pour rattacher le bon de reprise")
  const previous = open ? await prisma.user.findUnique({ where: { id: open.sellerUserId }, select: { name: true, email: true } }) : null
  return prisma.$transaction(async (tx) => {
    const stock = await tx.opsStock.findMany({ where: { locationId: input.vanId, onHand: { gt: 0 } }, select: { productId: true, onHand: true } })
    const number = await nextSortieNumber(tx)
    const sortie = await tx.opsSortie.create({
      data: {
        number,
        sellerUserId: ctx.userId,
        vanId: input.vanId,
        depotId: depot.id,
        note: `Reprise de la voiture${previous ? ` (relève de ${previous.name || previous.email})` : ""}${options.asIs ? " · stock repris tel quel au démarrage" : ""}`,
        lines: { create: stock.map((row) => ({ productId: row.productId, openingQty: row.onHand, qtyOut: 0 })) },
        ...(options.asIs ? { receivedAt: new Date(), receivedByUserId: ctx.userId } : {}),
      },
    })
    await tx.opsDayVan.upsert({ where: { userId: ctx.userId }, update: { locationId: input.vanId }, create: { userId: ctx.userId, locationId: input.vanId } })
    return sortie
  })
}
