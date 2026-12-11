import { TRITONIS_SHOP_NAME, getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import {
  TRADING_EMAIL,
  TRADING_PHONE_TEL,
} from "@/lib/trading-contact"
import { serializeJsonLd } from "@/lib/appsec-output"

export function TritonisShopStructuredData() {
  const siteUrl = getTritonisShopSiteUrl()
  const schema = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: TRITONIS_SHOP_NAME,
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/tritonis-shop/logo/icons/icon-512.png?v=6`,
      width: 512,
      height: 512,
    },
    image: `${siteUrl}/tritonis-shop/logo/og.png?v=6`,
    description:
      "Boutique en ligne Tritonis Shop — électronique, maison et lifestyle, commande et suivi de colis.",
    areaServed: { "@type": "Country", name: "Canada" },
    contactPoint: {
      "@type": "ContactPoint",
      telephone: TRADING_PHONE_TEL,
      email: TRADING_EMAIL,
      contactType: "customer service",
      availableLanguage: ["French", "English"],
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  )
}
