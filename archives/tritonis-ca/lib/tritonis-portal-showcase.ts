import { BusinessUnit } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { formatPrice, getVehicleCatalogCoverUrl, isShowPricesEnabled } from "@/lib/vehicle-helpers"
import {
  formatTritonisShopPrice,
  formatTritonisShopProductName,
  listTritonisShopProducts,
  tritonisShopProductImageUrl,
} from "@/lib/tritonis-shop-catalog"

export type TritonisShowcaseItem = {
  href: string
  image: string
  label: string
  meta?: string
}

function tradingVehicleHref(motorsSite: string, id: string) {
  const base = motorsSite.replace(/\/$/, "")
  if (base.endsWith("/trading")) return `${base}/vehicles/${id}`
  return `${base}/trading/vehicles/${id}`
}

function shopProductHref(shopSite: string, id: string) {
  return `${shopSite.replace(/\/$/, "")}/produits/${id}`
}

export async function getTritonisPortalShowcase(
  locale: string,
  motorsSite: string,
  shopSite: string,
): Promise<{ motors: TritonisShowcaseItem[]; shop: TritonisShowcaseItem[] }> {
  const motors: TritonisShowcaseItem[] = []
  const shop: TritonisShowcaseItem[] = []

  try {
    if (process.env.DATABASE_URL?.startsWith("mysql://")) {
      const vehicles = await prisma.vehicle.findMany({
        where: {
          businessUnit: BusinessUnit.TRADING,
          channel: "PUBLIC",
          status: "AVAILABLE",
        },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { versionRef: { select: { images: true } } },
      })
      for (const vehicle of vehicles) {
        const image = getVehicleCatalogCoverUrl(vehicle)
        if (!image) continue
        motors.push({
          href: tradingVehicleHref(motorsSite, vehicle.id),
          image,
          label: `${vehicle.brand} ${vehicle.model}`.trim() + (vehicle.year ? ` (${vehicle.year})` : ""),
          meta:
            isShowPricesEnabled(vehicle.showPrices) && vehicle.price > 0
              ? formatPrice(vehicle.price, vehicle.currency || "USD")
              : undefined,
        })
        if (motors.length >= 4) break
      }
    }
  } catch {
    /* vitrine Motors sans extraits */
  }

  try {
    const products = await listTritonisShopProducts()
    for (const product of products) {
      shop.push({
        href: shopProductHref(shopSite, product.id),
        image: tritonisShopProductImageUrl(product) || "",
        label: formatTritonisShopProductName(product, locale),
        meta: formatTritonisShopPrice(product.price, product.currency, locale),
      })
      if (shop.length >= 4) break
    }
  } catch {
    /* vitrine Shop sans extraits */
  }

  return { motors, shop }
}
