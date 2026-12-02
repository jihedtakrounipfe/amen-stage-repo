/**
 * Packages sourcing Amen — modèle commercial lancement (spec v1.1).
 * Pas de commission interco automatisée : cas par cas / manuel.
 */

export const AmenSourcingPackage = {
  PARTNER_NETWORK: "PARTNER_NETWORK",
  CLIENT_SUPPLIER: "CLIENT_SUPPLIER",
} as const

export type AmenSourcingPackageCode =
  (typeof AmenSourcingPackage)[keyof typeof AmenSourcingPackage]

export type AmenSourcingOffer = {
  code: AmenSourcingPackageCode
  /** Montant public client en dinars tunisiens ; null = sur devis */
  publicPriceTnd: number | null
  /** Ancien prix affiché barré (promo), en dinars tunisiens */
  oldPriceTnd?: number
  /** CTA principal vers le catalogue Tritonis */
  preferCatalogueCta: boolean
}

export const AMEN_SOURCING_CURRENCY = "TND" as const

export const AMEN_SOURCING_OFFERS: Record<AmenSourcingPackageCode, AmenSourcingOffer> =
  {
    PARTNER_NETWORK: {
      code: AmenSourcingPackage.PARTNER_NETWORK,
      publicPriceTnd: 0,
      oldPriceTnd: 299,
      preferCatalogueCta: true,
    },
    CLIENT_SUPPLIER: {
      code: AmenSourcingPackage.CLIENT_SUPPLIER,
      publicPriceTnd: null,
      preferCatalogueCta: false,
    },
  }

export const TRITONIS_CATALOGUE_URL = "/trading/vehicles/neuf"
export const AMEN_CONTACT_URL = "/amen/contact"
