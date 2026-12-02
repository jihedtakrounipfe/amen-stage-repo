import { MetadataRoute } from "next"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import { getAmenGroupSiteUrl } from "@/lib/amen-host"

export default function sitemap(): MetadataRoute.Sitemap {
  if (!isSearchIndexingEnabled()) return []

  return [
    {
      url: getAmenGroupSiteUrl(),
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ]
}
