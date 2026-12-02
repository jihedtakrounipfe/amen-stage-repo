import type { MetadataRoute } from "next"
import { getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import { toTritonisShopPublicPath } from "@/lib/tritonis-shop-host"
import {
  listTritonisShopCategories,
  listTritonisShopProducts,
} from "@/lib/tritonis-shop-catalog"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSearchIndexingEnabled()) return []

  const baseUrl = getTritonisShopSiteUrl()
  const publicUrl = (internalPath: string) =>
    `${baseUrl}${toTritonisShopPublicPath(internalPath, true)}`

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: publicUrl("/tritonis-shop"),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: publicUrl("/tritonis-shop/produits"),
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: publicUrl("/tritonis-shop/categories"),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: publicUrl("/tritonis-shop/about"),
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: publicUrl("/tritonis-shop/contact"),
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ]

  try {
    const [products, categories] = await Promise.all([
      listTritonisShopProducts(),
      listTritonisShopCategories(),
    ])

    return [
      ...staticPages,
      ...categories.map((category) => ({
        url: publicUrl(`/tritonis-shop/categories/${category.slug}`),
        lastModified: new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...products.map((product) => ({
        url: publicUrl(`/tritonis-shop/produits/${product.id}`),
        lastModified: product.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ]
  } catch {
    return staticPages
  }
}
