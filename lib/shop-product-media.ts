import { prisma } from "@/lib/prisma"
import { getShopCatalog } from "@/lib/shop-catalog-server"

export async function getShopProductImages(productId: string): Promise<string[]> {
  try {
    const rows = await prisma.shopProductImage.findMany({
      where: { productId },
      orderBy: { sortOrder: "asc" },
      select: { url: true },
    })
    if (rows.length > 0) {
      return rows
        .map((row) => row.url.trim())
        .filter(
          (url) =>
            url &&
            (url.includes("blob.vercel-storage.com") ||
              url.startsWith("/shop/") ||
              url.startsWith("/") ||
              !/^https?:\/\//i.test(url)),
        )
    }
  } catch {
    /* tables absent ou client Prisma non généré */
  }

  const product = await resolveShopProduct(productId)
  return product?.images?.length ? product.images : []
}

async function resolveShopProduct(productId: string) {
  const catalog = await getShopCatalog()
  return catalog.products.find((item) => item.id === productId)
}

export async function getShopProductReviews(productId: string) {
  try {
    return await prisma.shopProductReview.findMany({
      where: { productId, isActive: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    })
  } catch {
    return []
  }
}

export async function getShopProductRatingSummary(productId: string) {
  try {
    const agg = await prisma.shopProductReview.aggregate({
      where: { productId, isActive: true },
      _avg: { rating: true },
      _count: { _all: true },
    })
    return {
      average: agg._avg.rating ?? 0,
      count: agg._count._all,
    }
  } catch {
    return { average: 0, count: 0 }
  }
}
