import { AMEN_EMAIL, AMEN_FACEBOOK, AMEN_PHONE_TEL } from "@/lib/amen-contact"
import { AMEN_SHOP_NAME, GROS_SITE_URL } from "@/lib/amen-gros"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { serializeJsonLd } from "@/lib/appsec-output"

export async function ShopStructuredData() {
  const { categories } = await getShopCatalog()

  const schema = {
    "@context": "https://schema.org",
    "@type": "WholesaleStore",
    name: AMEN_SHOP_NAME,
    url: GROS_SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${GROS_SITE_URL}/shop/logo/icons/icon-512.png?v=7`,
      width: 512,
      height: 512,
    },
    image: `${GROS_SITE_URL}/shop/logo/og.png`,
    description:
      "Vente en gros, vente en détail et sourcing international avec politique qualité exigeante, sur demande.",
    areaServed: { "@type": "Country", name: "Tunisie" },
    sameAs: [AMEN_FACEBOOK],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: AMEN_PHONE_TEL,
      email: AMEN_EMAIL,
      contactType: "Sales",
      availableLanguage: ["French", "English", "Arabic"],
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: AMEN_SHOP_NAME,
      itemListElement: categories.map((category) => ({
        "@type": "OfferCatalog",
        name: category.name.fr,
        url: `${GROS_SITE_URL}/categories/${category.slug}`,
      })),
    },
  }

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
  )
}
