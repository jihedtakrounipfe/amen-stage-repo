import { MetadataRoute } from "next"
import { prisma } from "@/lib/prisma"

import { getFcrSiteUrl } from "@/lib/amen-host"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSearchIndexingEnabled()) return []

  const baseUrl = getFcrSiteUrl()

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/tarif`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/domaines`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/pourquoi-nous`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/veille-legale`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ]

  // Articles de veille légale publiés
  try {
    if (process.env.DATABASE_URL?.startsWith("mysql://")) {
      const articles = await prisma.article.findMany({
        where: {
          status: "PUBLISHED",
          businessUnit: "AMEN",
        },
        select: {
          slug: true,
          updatedAt: true,
          publishedAt: true,
        },
        take: 500,
      })

      const articlePages: MetadataRoute.Sitemap = articles.map((article) => ({
        url: `${baseUrl}/veille-legale/${article.slug}`,
        lastModified: article.updatedAt || article.publishedAt || new Date(),
        changeFrequency: "monthly",
        priority: 0.6,
      }))

      return [...staticPages, ...articlePages]
    }
  } catch (error) {
    console.error("Error generating Amen sitemap articles:", error)
  }

  return staticPages
}
