import type { MetadataRoute } from "next"
import { GROS_SITE_URL } from "@/lib/amen-gros"
import { toGrosPublicPath } from "@/lib/gros-host"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSearchIndexingEnabled()) return []

  const catalog = await getShopCatalog()
  const pages = [
    "/gros",
    "/gros/categories",
    "/gros/detail",
    "/gros/politique",
    "/gros/demande",
    "/gros/contact",
    ...catalog.categories.map((category) => `/gros/categories/${category.slug}`),
    ...catalog.products.map((product) => `/gros/produits/${product.id}`),
  ]

  return pages.map((path) => ({
    url: `${GROS_SITE_URL}${toGrosPublicPath(path, true)}`,
    lastModified: new Date(),
  }))
}
