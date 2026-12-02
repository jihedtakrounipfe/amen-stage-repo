import { prisma } from "@/lib/prisma"

/** Solde de gratuités disponibles par article (reçues fournisseur − données clients). */
export async function freeGoodsBalances() {
  const rows = await prisma.opsFreeIssue.groupBy({
    by: ["productId", "direction"],
    _sum: { qty: true },
  })
  const map = new Map<string, { inQty: number; outQty: number }>()
  for (const row of rows) {
    const current = map.get(row.productId) ?? { inQty: 0, outQty: 0 }
    if (row.direction === "IN_SUPPLIER") current.inQty += row._sum.qty ?? 0
    if (row.direction === "OUT_CUSTOMER") current.outQty += row._sum.qty ?? 0
    map.set(row.productId, current)
  }
  const products = await prisma.opsProduct.findMany({
    where: { id: { in: [...map.keys()] }, active: true },
    select: { id: true, name: true, sku: true },
  })
  return products.map((product) => {
    const bal = map.get(product.id) ?? { inQty: 0, outQty: 0 }
    return {
      productId: product.id,
      name: product.name,
      sku: product.sku,
      received: bal.inQty,
      given: bal.outQty,
      available: bal.inQty - bal.outQty,
    }
  })
}

export async function syncFreeFromPurchase(purchaseId: string, sellerUserId: string) {
  const purchase = await prisma.opsPurchase.findUnique({
    where: { id: purchaseId },
    include: { lines: true },
  })
  if (!purchase) return
  for (const line of purchase.lines) {
    if (line.freeQty <= 0) continue
    const exists = await prisma.opsFreeIssue.findFirst({
      where: { purchaseId, productId: line.productId, direction: "IN_SUPPLIER" },
    })
    if (exists) continue
    await prisma.opsFreeIssue.create({
      data: {
        direction: "IN_SUPPLIER",
        productId: line.productId,
        qty: line.freeQty * line.packSize,
        supplierId: purchase.supplierId,
        purchaseId: purchase.id,
        sellerUserId,
        note: `Gratuités réception ${purchase.number}`,
      },
    })
  }
}
