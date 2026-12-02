import { prisma } from "@/lib/prisma"
import { consumeWebReservation, releaseWeb, reserveWeb } from "@/lib/ops/stock"

export type ShopCartItem = { productId: string; quantity: number; name?: string }

/** Résout l’article Ops lié au produit Amen Shop (lien explicite ou même id/SKU). */
export async function resolveOpsProductId(amenShopProductId: string): Promise<string | null> {
  const shop = await prisma.amenShopProduct.findUnique({
    where: { id: amenShopProductId },
    select: { id: true, opsProductId: true },
  })
  if (shop?.opsProductId) return shop.opsProductId
  const byId = await prisma.opsProduct.findUnique({ where: { id: amenShopProductId }, select: { id: true } })
  if (byId) return byId.id
  const bySku = await prisma.opsProduct.findUnique({ where: { sku: amenShopProductId }, select: { id: true } })
  return bySku?.id ?? null
}

async function depotId() {
  const depot = await prisma.opsLocation.findFirst({ where: { kind: "DEPOT", active: true }, select: { id: true } })
  if (!depot) throw new Error("Aucun dépôt Ops pour réserver le stock web")
  return depot.id
}

export async function reserveShopCart(items: ShopCartItem[], ref: string) {
  const locationId = await depotId()
  const reserved: Array<{ opsProductId: string; qty: number }> = []
  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1))
      const opsProductId = await resolveOpsProductId(item.productId)
      if (!opsProductId) {
        throw new Error(`Produit shop non lié au stock Ops : ${item.name || item.productId}`)
      }
      const stock = await tx.opsStock.findUnique({
        where: { productId_locationId: { productId: opsProductId, locationId } },
      })
      const next = reserveWeb({ onHand: stock?.onHand ?? 0, reserved: stock?.reserved ?? 0 }, qty)
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId: opsProductId, locationId } },
        update: { reserved: next.reserved },
        create: { productId: opsProductId, locationId, onHand: next.onHand, reserved: next.reserved },
      })
      await tx.opsStockMove.create({
        data: { productId: opsProductId, locationId, qty, reason: "WEB_RESERVE", ref },
      })
      reserved.push({ opsProductId, qty })
    }
  })
  return reserved
}

export async function releaseShopCart(items: ShopCartItem[], ref: string) {
  const locationId = await depotId()
  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1))
      const opsProductId = await resolveOpsProductId(item.productId)
      if (!opsProductId) continue
      const stock = await tx.opsStock.findUnique({
        where: { productId_locationId: { productId: opsProductId, locationId } },
      })
      if (!stock?.reserved) continue
      const next = releaseWeb({ onHand: stock.onHand, reserved: stock.reserved }, Math.min(qty, stock.reserved))
      await tx.opsStock.update({
        where: { productId_locationId: { productId: opsProductId, locationId } },
        data: { reserved: next.reserved },
      })
      await tx.opsStockMove.create({
        data: { productId: opsProductId, locationId, qty, reason: "WEB_RELEASE", ref },
      })
    }
  })
}

export async function consumeShopCart(items: ShopCartItem[], ref: string) {
  const locationId = await depotId()
  const lines: Array<{ opsProductId: string; qty: number }> = []
  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1))
      const opsProductId = await resolveOpsProductId(item.productId)
      if (!opsProductId) throw new Error(`Produit shop non lié : ${item.productId}`)
      const stock = await tx.opsStock.findUnique({
        where: { productId_locationId: { productId: opsProductId, locationId } },
      })
      const next = consumeWebReservation({ onHand: stock?.onHand ?? 0, reserved: stock?.reserved ?? 0 }, qty)
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId: opsProductId, locationId } },
        update: { onHand: next.onHand, reserved: next.reserved },
        create: { productId: opsProductId, locationId, onHand: next.onHand, reserved: next.reserved },
      })
      await tx.opsStockMove.create({
        data: { productId: opsProductId, locationId, qty: -qty, reason: "SALE", ref },
      })
      lines.push({ opsProductId, qty })
    }
  })
  return { locationId, lines }
}

export function cartItemsFromMetadata(metadata: unknown): ShopCartItem[] {
  if (!metadata || typeof metadata !== "object") return []
  const meta = metadata as Record<string, unknown>
  if (Array.isArray(meta.productItems)) {
    return meta.productItems
      .filter((item): item is ShopCartItem => !!item && typeof item === "object" && "productId" in item)
      .map((item) => ({
        productId: String(item.productId),
        quantity: Number((item as ShopCartItem).quantity) || 1,
        name: (item as ShopCartItem).name,
      }))
  }
  if (typeof meta.productId === "string" && meta.productId) {
    return [{ productId: meta.productId, quantity: Number(meta.quantity) || 1, name: String(meta.product || "") }]
  }
  return []
}
