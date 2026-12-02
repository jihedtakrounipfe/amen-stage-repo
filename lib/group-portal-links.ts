import { getCarsSiteUrl, CARS_DOMAIN } from "@/lib/amen-cars"
import { getShopSiteUrl } from "@/lib/amen-gros"
import { getFcrDomain, getFcrSiteUrl } from "@/lib/amen-host"
import { getGrosDomain } from "@/lib/gros-host"

export type GroupPortalLink = {
  id: string
  href: string
  domain: string
  title: string
  brand: string
  description: string
  bullets: string[]
  accent: string
  glow: string
  logoSrc: string
  logoSrcDark?: string
  logoWidth: number
  logoHeight: number
  logoClass: string
  /** Affichage spécifique (ex. mark + texte pour Cars). */
  logoVariant?: "default" | "cars"
  subtitle?: string
  coverSrc: string
  productSrcs?: string[]
  visual: "photo" | "product"
}

export function getGroupPortalLinks(): GroupPortalLink[] {
  const fcrUrl = getFcrSiteUrl()
  const shopUrl = getShopSiteUrl()
  const carsUrl = getCarsSiteUrl()

  return [
    {
      id: "fcr",
      href: fcrUrl,
      domain: getFcrDomain(),
      title: "Sourcing & suivi automobile",
      brand: "Amen Global Assistance",
      description:
        "Sourcing et accompagnement de votre projet automobile en Tunisie. Partenaires vérifiés ou fournisseur sur devis — homologation, douane et dossier FCR.",
      bullets: ["Sourcing automobile", "Suivi de dossier", "FCR & homologation"],
      accent: "linear-gradient(90deg, #fd5300, #0f1c28)",
      glow: "rgba(253, 83, 0, 0.18)",
      logoSrc: "/amen/logo/logo-full-light.png?v=24",
      logoSrcDark: "/amen/logo/logo-full-dark.png?v=21",
      logoWidth: 1279,
      logoHeight: 638,
      logoClass: "",
      coverSrc: "/amen/images/su7.jpg",
      visual: "photo",
    },
    {
      id: "shop",
      href: shopUrl,
      domain: getGrosDomain(),
      title: "Gros, détail & sourcing",
      brand: "Amen Shop",
      description:
        "Électronique, maison, agricole et plus — sourcé worldwide. Vente en volume pour entreprises et revendeurs, ou en détail pour un besoin précis, avec devis et accompagnement.",
      bullets: ["Gros & détail", "Sourcing international", "Devis sur mesure"],
      accent: "linear-gradient(90deg, #fd5300, #1a1a1a)",
      glow: "rgba(253, 83, 0, 0.18)",
      logoSrc: "/shop/logo/logo-amen.png?v=7",
      logoSrcDark: "/shop/logo/logo-amen-dark.png?v=7",
      logoWidth: 900,
      logoHeight: 444,
      logoClass: "",
      coverSrc: "/shop/products/divers.jpg?v=9",
      visual: "photo",
    },
    {
      id: "cars",
      href: carsUrl,
      domain: CARS_DOMAIN,
      title: "Occasion & showroom",
      brand: "Amen Cars",
      description:
        "Showroom virtuel Amen Cars : parcourez nos voitures d’occasion en Tunisie, contactez-nous — accompagnement commercial et prix en dinars.",
      bullets: ["Voitures d’occasion", "Showroom en ligne", "Accompagnement local"],
      accent: "linear-gradient(90deg, #0a2a6e, #010c36)",
      glow: "rgba(10, 42, 110, 0.2)",
      logoSrc: "/cars/logo/logo-mark-light.png?v=3",
      logoSrcDark: "/cars/logo/logo-mark-dark.png?v=3",
      logoWidth: 450,
      logoHeight: 337,
      logoClass: "",
      logoVariant: "cars",
      coverSrc: "/cars/hero/leo-7.jpg",
      visual: "photo",
    },
  ]
}
