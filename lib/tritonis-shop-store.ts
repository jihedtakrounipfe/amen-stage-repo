import { prisma } from "@/lib/prisma"
import { formatTritonisShopProductName } from "@/lib/tritonis-shop-catalog"

export async function loadCartLines(where: { customerId?: string; sessionId?: string | null }) {
  if (!where.customerId && !where.sessionId) return []
  return prisma.tritonisShopCartItem.findMany({
    where: where.customerId
      ? { customerId: where.customerId }
      : { sessionId: where.sessionId || undefined, customerId: null },
    include: { product: { include: { category: { select: { slug: true, name: true } } } } },
    orderBy: { createdAt: "asc" },
  })
}

export function mapCartForUi(lines: Awaited<ReturnType<typeof loadCartLines>>, locale = "fr") {
  return lines
    .filter((line) => line.product.isActive)
    .map((line) => ({
      id: line.id,
      productId: line.productId,
      quantity: line.quantity,
      name: formatTritonisShopProductName(line.product, locale),
      price: line.product.price,
      currency: line.product.currency,
      imageUrl: line.product.imageUrl,
      stockQty: line.product.stockQty ?? 25,
      hrefId: line.product.id,
    }))
}

export async function mergeGuestCartIntoCustomer(sessionId: string, customerId: string) {
  const guest = await prisma.tritonisShopCartItem.findMany({
    where: { sessionId, customerId: null },
  })
  for (const item of guest) {
    const existing = await prisma.tritonisShopCartItem.findFirst({
      where: { customerId, productId: item.productId },
    })
    if (existing) {
      await prisma.tritonisShopCartItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(99, existing.quantity + item.quantity) },
      })
      await prisma.tritonisShopCartItem.delete({ where: { id: item.id } })
    } else {
      await prisma.tritonisShopCartItem.update({
        where: { id: item.id },
        data: { customerId, sessionId: null },
      })
    }
  }
}
