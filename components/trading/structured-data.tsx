import { TRADING_EMAIL, TRADING_PHONE_TEL } from "@/lib/trading-contact"
import { serializeJsonLd } from "@/lib/appsec-output"

export function TradingStructuredData() {
  const companyName = process.env.NEXT_PUBLIC_COMPANY_NAME || "Tritonis"
  const siteUrl = process.env.NEXT_PUBLIC_TRADING_URL || "https://www.tritonismotors.com"

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": companyName,
    "url": siteUrl,
    "logo": `${siteUrl}/trading/logo/logo-tt.png`,
    "description": "Vente et export de véhicules neufs et d’occasion venus d’Asie.",
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": TRADING_PHONE_TEL,
      "email": TRADING_EMAIL,
      "contactType": "Customer Service",
      "availableLanguage": ["French", "English", "Arabic"],
      "areaServed": "CA"
    },
    "address": {
      "@type": "PostalAddress",
      "addressCountry": "CA"
    },
    "sameAs": [
      // Ajouter vos réseaux sociaux
    ]
  }

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": companyName,
    "url": siteUrl,
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": `${siteUrl}/trading/vehicles?search={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    }
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteSchema) }}
      />
    </>
  )
}
