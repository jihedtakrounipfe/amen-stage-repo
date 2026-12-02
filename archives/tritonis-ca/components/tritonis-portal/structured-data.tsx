import { TRADING_EMAIL } from "@/lib/trading-contact"
import { getCompanyName } from "@/lib/brand"
import { getTradingSiteUrl } from "@/lib/trading-site-url"
import { TRITONIS_SHOP_NAME, getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import { getTritonisPortalSiteUrl } from "@/lib/tritonis-portal-host"
import {
  SITE_ICON_CACHE,
  TRITONIS_PORTAL_ICONS_BASE,
  siteIconUrl,
} from "@/lib/site-icons"

export function TritonisPortalStructuredData() {
  const siteUrl = getTritonisPortalSiteUrl()
  const motorsName = getCompanyName("trading")

  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Tritonis Global Trading",
    url: siteUrl,
    logo: `${siteUrl}${siteIconUrl(TRITONIS_PORTAL_ICONS_BASE, "icon-192.png", SITE_ICON_CACHE.tritonisPortal)}`,
    description:
      "Tritonis Global Trading accompagne ses clients depuis le Canada pour l’achat de véhicules et de produits à l’international, avec un suivi jusqu’à la livraison.",
    contactPoint: {
      "@type": "ContactPoint",
      email: TRADING_EMAIL,
      contactType: "customer service",
      availableLanguage: ["French", "English", "Arabic"],
    },
    subOrganization: [
      {
        "@type": "Organization",
        name: motorsName,
        url: getTradingSiteUrl(),
      },
      {
        "@type": "Organization",
        name: TRITONIS_SHOP_NAME,
        url: getTritonisShopSiteUrl(),
      },
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}
