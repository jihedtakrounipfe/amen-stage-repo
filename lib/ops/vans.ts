import type { OpsLocation } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { tnDayRange } from "@/lib/ops/live"

/**
 * Voitures qu'un vendeur peut utiliser : la sienne et celles qu'on lui a attribuées
 * (Utilisateurs → emplacements : remplacement, panne). Ce sont les seules où il peut vendre.
 */
export async function vansFor(ctx: OpsContext) {
  return prisma.opsLocation.findMany({
    where: {
      kind: "VAN",
      active: true,
      ...(ctx.seeAllStock || ctx.role === "ADMIN" ? {} : { id: { in: ctx.locationIds } }),
    },
    orderBy: { name: "asc" },
  })
}

/**
 * Voiture du jour : celle de la tournée en cours aujourd'hui, sinon celle choisie par le vendeur,
 * sinon la sienne, sinon la première permise.
 */
export async function currentVan(ctx: OpsContext): Promise<{ van: OpsLocation | null; vans: OpsLocation[] }> {
  const vans = await vansFor(ctx)
  if (!vans.length) return { van: null, vans }
  const today = tnDayRange()
  const [tour, chosen] = await Promise.all([
    prisma.opsTour.findFirst({
      where: { sellerUserId: ctx.userId, status: "IN_PROGRESS", date: { gte: today.from, lt: today.to }, locationId: { in: vans.map((van) => van.id) } },
      orderBy: { date: "desc" },
      select: { locationId: true },
    }),
    prisma.opsDayVan.findUnique({ where: { userId: ctx.userId } }).catch(() => null),
  ])
  const pick = (id?: string | null) => (id ? vans.find((van) => van.id === id) : undefined)
  const van =
    pick(tour?.locationId) ??
    pick(chosen?.locationId) ??
    vans.find((row) => row.sellerUserId === ctx.userId) ??
    vans.find((row) => !row.sellerUserId) ??
    vans[0]
  return { van, vans }
}

/** Met la voiture du jour en tête : c'est elle que l'écran de vente propose d'abord. */
export function vanFirst<T extends { id: string; kind: string }>(locations: T[], vanId: string | null | undefined) {
  if (!vanId) return locations
  return [...locations].sort((a, b) => Number(b.id === vanId) - Number(a.id === vanId))
}

/**
 * Change la voiture du jour. Avec `moveStock` (panne, échange en cours de tournée) :
 * tout le stock passe dans la nouvelle voiture, le bon de sortie ouvert de l'ancienne est arrêté
 * sans écart et un bon équivalent est ouvert sur la nouvelle ; la tournée du jour suit.
 */
export async function switchVan(ctx: OpsContext, input: { toId: string; moveStock: boolean }) {
  const { van: from, vans } = await currentVan(ctx)
  const to = vans.find((row) => row.id === input.toId)
  if (!to) throw new Error("Cette voiture ne vous est pas permise")
  if (from && from.id === to.id) return { moved: 0 }
  const today = tnDayRange()
  let moved = 0
  let closeId: string | null = null

  await prisma.$transaction(async (tx) => {
    const tour = await tx.opsTour.findFirst({
      where: { sellerUserId: ctx.userId, status: { in: ["PLANNED", "IN_PROGRESS"] }, date: { gte: today.from, lt: today.to } },
      orderBy: { date: "desc" },
    })
    if (input.moveStock && from) {
      const rows = await tx.opsStock.findMany({ where: { locationId: from.id, onHand: { gt: 0 } } })
      const opening = new Map<string, number>()
      for (const row of rows) {
        const target = await tx.opsStock.findUnique({ where: { productId_locationId: { productId: row.productId, locationId: to.id } } })
        opening.set(row.productId, target?.onHand ?? 0)
        await tx.opsStock.update({ where: { productId_locationId: { productId: row.productId, locationId: from.id } }, data: { onHand: 0, reserved: 0 } })
        await tx.opsStock.upsert({
          where: { productId_locationId: { productId: row.productId, locationId: to.id } },
          update: { onHand: (target?.onHand ?? 0) + row.onHand },
          create: { productId: row.productId, locationId: to.id, onHand: row.onHand, reserved: 0 },
        })
        await tx.opsStockMove.createMany({
          data: [
            { productId: row.productId, locationId: from.id, qty: -row.onHand, reason: "TRANSFER_OUT", ref: `VOITURE ${to.name}` },
            { productId: row.productId, locationId: to.id, qty: row.onHand, reason: "TRANSFER_IN", ref: `VOITURE ${from.name}` },
          ],
        })
        moved += row.onHand
      }
      // Bon de sortie ouvert : arrêté sur l'ancienne voiture (tout est « rendu »), repris sur la nouvelle.
      const open = await tx.opsSortie.findFirst({ where: { vanId: from.id, status: "ISSUED" }, orderBy: { createdAt: "desc" } })
      if (open) {
        closeId = open.id
        const { nextSortieNumber } = await import("@/lib/ops/field")
        const number = await nextSortieNumber(tx)
        const lines = rows.map((row) => ({ productId: row.productId, openingQty: opening.get(row.productId) ?? 0, qtyOut: row.onHand }))
        if (lines.length) {
          await tx.opsSortie.create({
            data: {
              number,
              sellerUserId: ctx.userId,
              vanId: to.id,
              depotId: open.depotId,
              tourId: tour?.id ?? open.tourId,
              note: `Changement de voiture : stock repris de ${from.name} (bon ${open.number})`,
              lines: { create: lines },
            },
          })
        }
      }
    }
    // La tournée du jour suit la voiture (si elle n'a pas déjà démarré ailleurs sans transfert).
    if (tour && (input.moveStock || !tour.startStock)) await tx.opsTour.update({ where: { id: tour.id }, data: { locationId: to.id } })
    await tx.opsDayVan.upsert({ where: { userId: ctx.userId }, update: { locationId: to.id }, create: { userId: ctx.userId, locationId: to.id } })
  })

  if (closeId) {
    // Après le transfert, ce qui « devrait rester » dans l'ancienne voiture vaut zéro : aucun écart.
    const { closeSortie } = await import("@/lib/ops/field")
    await closeSortie(closeId, {}, { system: true })
  }
  return { moved }
}

/**
 * Voitures dont le stock est encore au nom d'un autre vendeur (bon de chargement ouvert) :
 * celui qui démarre sa tournée avec elle reprend ce stock.
 */
export async function vanHolders(vanIds: string[], userId: string) {
  if (!vanIds.length) return new Map<string, { name: string; number: string; units: number }>()
  const open = await prisma.opsSortie.findMany({
    where: { vanId: { in: vanIds }, status: "ISSUED", sellerUserId: { not: userId } },
    orderBy: { createdAt: "desc" },
    select: { vanId: true, number: true, sellerUserId: true },
  })
  const [users, stocks] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: open.map((row) => row.sellerUserId) } }, select: { id: true, name: true, email: true } }),
    prisma.opsStock.groupBy({ by: ["locationId"], where: { locationId: { in: open.map((row) => row.vanId) }, onHand: { gt: 0 } }, _sum: { onHand: true } }),
  ])
  const holders = new Map<string, { name: string; number: string; units: number }>()
  for (const row of open) {
    if (holders.has(row.vanId)) continue
    const user = users.find((item) => item.id === row.sellerUserId)
    holders.set(row.vanId, {
      name: user?.name || user?.email || "un autre vendeur",
      number: row.number,
      units: stocks.find((item) => item.locationId === row.vanId)?._sum.onHand ?? 0,
    })
  }
  return holders
}
