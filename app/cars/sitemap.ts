import type { MetadataRoute } from "next"
import { CARS_SITE_URL } from "@/lib/amen-cars"
import { toCarsPublicPath } from "@/lib/cars-host"
import { listAmenCarsVehicles } from "@/lib/amen-cars-catalog"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSearchIndexingEnabled()) return []

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${CARS_SITE_URL}${toCarsPublicPath("/cars", true)}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${CARS_SITE_URL}${toCarsPublicPath("/cars/vehicules", true)}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${CARS_SITE_URL}${toCarsPublicPath("/cars/contact", true)}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${CARS_SITE_URL}${toCarsPublicPath("/cars/marques", true)}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ]

  try {
    const vehicles = await listAmenCarsVehicles()
    return [
      ...staticPages,
      ...vehicles.map((vehicle) => ({
        url: `${CARS_SITE_URL}${toCarsPublicPath(`/cars/vehicules/${vehicle.id}`, true)}`,
        lastModified: vehicle.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ]
  } catch {
    return staticPages
  }
}
