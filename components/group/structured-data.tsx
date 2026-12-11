import { AMEN_EMAIL } from "@/lib/amen-contact"
import { getAmenGroupSiteUrl, getFcrSiteUrl } from "@/lib/amen-host"
import { GROUP_ICONS_BASE, SITE_ICON_CACHE, siteIconUrl } from "@/lib/site-icons"
import { serializeJsonLd } from "@/lib/appsec-output"

export function GroupStructuredData() {
  const siteUrl = getAmenGroupSiteUrl()

  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Amen Global",
    url: siteUrl,
    logo: `${siteUrl}${siteIconUrl(GROUP_ICONS_BASE, "icon-192.png", SITE_ICON_CACHE.group)}`,
    description:
      "Groupe commercial Amen : assistance FCR et sourcing automobile, vente en gros Amen Shop, automobiles Amen Cars.",
    contactPoint: {
      "@type": "ContactPoint",
      email: AMEN_EMAIL,
      contactType: "customer service",
      availableLanguage: ["French", "English", "Arabic"],
    },
    subOrganization: [
      {
        "@type": "Organization",
        name: "Amen Global Assistance",
        url: getFcrSiteUrl(),
      },
      {
        "@type": "Organization",
        name: "Amen Shop",
        url: process.env.NEXT_PUBLIC_SHOP_URL || "https://shop.amenglobal.tn",
      },
      {
        "@type": "Organization",
        name: "Amen Cars",
        url: process.env.NEXT_PUBLIC_CARS_URL || "https://cars.amenglobal.tn",
      },
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  )
}
