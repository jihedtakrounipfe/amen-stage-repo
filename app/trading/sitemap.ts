import { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { PUBLIC_NEUF_STATUSES, PUBLIC_OCCASION_STATUSES } from '@/lib/vehicle-status'
import { isSearchIndexingEnabled } from '@/lib/search-indexing'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSearchIndexingEnabled()) return []

  const baseUrl = process.env.NEXT_PUBLIC_TRADING_URL || 'https://www.tritonismotors.com'

  // Pages statiques publiques
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/trading/vehicles/neuf`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/trading/vehicles/occasion`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/trading/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/trading/services`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/trading/faq`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/trading/actualites`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/trading/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ]

  const publicStatuses = Array.from(
    new Set([...PUBLIC_NEUF_STATUSES, ...PUBLIC_OCCASION_STATUSES])
  )

  try {
    const [vehicles, articles] = await Promise.all([
      prisma.vehicle.findMany({
        where: {
          businessUnit: 'TRADING',
          channel: 'PUBLIC',
          status: { in: publicStatuses },
        },
        select: {
          id: true,
          updatedAt: true,
        },
        take: 1000,
      }),
      prisma.article.findMany({
        where: {
          status: 'PUBLISHED',
          businessUnit: 'TRADING',
        },
        select: {
          slug: true,
          updatedAt: true,
          publishedAt: true,
        },
        take: 500,
      }),
    ])

    const vehiclePages: MetadataRoute.Sitemap = vehicles.map((vehicle) => ({
      url: `${baseUrl}/trading/vehicles/${vehicle.id}`,
      lastModified: vehicle.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    }))

    const articlePages: MetadataRoute.Sitemap = articles.map((article) => ({
      url: `${baseUrl}/trading/actualites/${article.slug}`,
      lastModified: article.updatedAt || article.publishedAt || new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    }))

    return [...staticPages, ...vehiclePages, ...articlePages]
  } catch (error) {
    console.error('Error generating Tritonis sitemap:', error)
    return staticPages
  }
}
