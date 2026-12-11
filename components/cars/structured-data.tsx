import { AMEN_EMAIL, AMEN_FACEBOOK, AMEN_PHONE_TEL } from "@/lib/amen-contact"
import { AMEN_CARS_NAME, CARS_SITE_URL } from "@/lib/amen-cars"
import { CARS_ICONS_BASE, SITE_ICON_CACHE, siteIconUrl } from "@/lib/site-icons"
import { serializeJsonLd } from "@/lib/appsec-output"

export function CarsStructuredData() {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "AutoDealer",
    name: AMEN_CARS_NAME,
    url: CARS_SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${CARS_SITE_URL}${siteIconUrl(CARS_ICONS_BASE, "icon-192.png", SITE_ICON_CACHE.cars)}`,
      width: 192,
      height: 192,
    },
    description: "Vente de véhicules d’occasion en Tunisie",
    areaServed: { "@type": "Country", name: "Tunisie" },
    sameAs: [AMEN_FACEBOOK],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: AMEN_PHONE_TEL,
      email: AMEN_EMAIL,
      contactType: "Sales",
      availableLanguage: ["French", "English", "Arabic"],
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }}
    />
  )
}
