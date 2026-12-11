import { AMEN_EMAIL, AMEN_FACEBOOK, AMEN_PHONE_TEL } from "@/lib/amen-contact"
import { getFcrSiteUrl } from "@/lib/amen-host"
import { serializeJsonLd } from "@/lib/appsec-output"

export function AmenStructuredData() {
  const siteUrl = getFcrSiteUrl()

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "name": "Amen Global Assistance",
    "url": siteUrl,
    "logo": {
      "@type": "ImageObject",
      "url": `${siteUrl}/amen/logo/icons/icon-192.png`,
      "width": 192,
      "height": 192,
    },
    "image": `${siteUrl}/amen/logo/logo-full-light.png`,
    "description": "Cabinet de Conseil et d'Assistance Mandataire pour l'import automobile en Tunisie",
    "serviceType": "Conseil Automobile",
    "sameAs": [AMEN_FACEBOOK],
    "areaServed": {
      "@type": "Country",
      "name": "Tunisie"
    },
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": AMEN_PHONE_TEL,
      "email": AMEN_EMAIL,
      "contactType": "Customer Service",
      "availableLanguage": ["French", "English", "Arabic"]
    }
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }}
    />
  )
}
