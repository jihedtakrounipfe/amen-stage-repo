import { MetadataRoute } from "next"
import { isSearchIndexingEnabled } from "@/lib/search-indexing"
import { getTritonisPortalSiteUrl } from "@/lib/tritonis-portal-host"

export default function sitemap(): MetadataRoute.Sitemap {
  if (!isSearchIndexingEnabled()) return []

  return [
    {
      url: getTritonisPortalSiteUrl(),
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ]
}
