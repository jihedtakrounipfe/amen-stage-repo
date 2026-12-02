import { getCompanyName } from "@/lib/brand"
import { getTradingDisplayHost, getTradingSiteUrl } from "@/lib/trading-site-url"
import { TRITONIS_SHOP_NAME, getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import { getTritonisShopDomain } from "@/lib/tritonis-shop-host"

export type TritonisPortalLink = {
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
  coverSrc: string
}

export function getTritonisPortalLinks(): TritonisPortalLink[] {
  return [
    {
      id: "shop",
      href:
        process.env.NODE_ENV !== "production"
          ? "http://localhost:3000/tritonis-shop"
          : getTritonisShopSiteUrl(),
      domain: getTritonisShopDomain(),
      title: "Boutique en ligne",
      brand: TRITONIS_SHOP_NAME,
      description:
        "Tritonis Shop est la boutique en ligne de Tritonis Global Trading. Commandez en quelques clics, livraison et suivi de colis.",
      bullets: ["Catalogue en ligne", "Panier & compte client", "Livraison avec suivi"],
      accent: "linear-gradient(90deg, #f05a28, #0c2340)",
      glow: "rgba(240, 90, 40, 0.18)",
      logoSrc: "/tritonis-shop/logo/tritonis-shop-logo.png?v=12",
      logoWidth: 1359,
      logoHeight: 1242,
      coverSrc: "/tritonis/covers/shop.jpg?v=3",
    },
    {
      id: "motors",
      // Toujours www.tritonismotors.com (jamais tritonis.ca / chemin relatif).
      href: getTradingSiteUrl(),
      domain: getTradingDisplayHost(),
      title: "Véhicules & export",
      brand: getCompanyName("trading"),
      description:
        "Tritonis Motors sélectionne, vend et exporte des véhicules neufs et d’occasion. Catalogue, devis et accompagnement jusqu’à la destination.",
      bullets: ["Véhicules neufs & occasion", "Export international", "Accompagnement dédié"],
      accent: "linear-gradient(90deg, #b11226, #1a0a0c)",
      glow: "rgba(177, 18, 38, 0.18)",
      logoSrc: "/trading/logo/logo-tt.png",
      logoWidth: 1312,
      logoHeight: 1199,
      coverSrc: "/tritonis/covers/motors.webp?v=1",
    },
  ]
}
