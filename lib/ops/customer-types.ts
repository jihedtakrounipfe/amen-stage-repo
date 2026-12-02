/**
 * Types de clients du terrain tunisien (distribution grande conso).
 * La valeur est stockée telle quelle dans OpsCustomer.category ; les anciennes valeurs restent valides.
 * Icônes : noms lucide-react, rendus par les composants client.
 */

export type CustomerTypeIcon =
  | "warehouse"
  | "boxes"
  | "store"
  | "shopping-basket"
  | "shopping-cart"
  | "newspaper"
  | "hotel"
  | "utensils"
  | "coffee"
  | "croissant"
  | "pill"
  | "building"
  | "user"

export type CustomerType = {
  value: string
  label: string
  plural: string
  group: "Distribution" | "Commerce de détail" | "Cafés, hôtels, restaurants" | "Autres"
  color: string
  icon: CustomerTypeIcon
  /** Taille du marqueur sur la carte : les gros comptes se voient de loin. */
  size: "lg" | "md" | "sm"
}

/** Ordre d'affichage voulu : épicerie (hanout), superette, grossiste, puis les autres. */
export const CUSTOMER_TYPES: CustomerType[] = [
  { value: "EPICERIE", label: "Épicerie (hanout)", plural: "Épiceries", group: "Commerce de détail", color: "#16a34a", icon: "shopping-basket", size: "sm" },
  { value: "SUPERETTE", label: "Superette / grande surface", plural: "Superettes", group: "Commerce de détail", color: "#7c3aed", icon: "shopping-cart", size: "md" },
  { value: "GROSSISTE", label: "Grossiste", plural: "Grossistes", group: "Distribution", color: "#1d4ed8", icon: "warehouse", size: "lg" },
  { value: "DEMI_GROS", label: "Demi-grossiste", plural: "Demi-grossistes", group: "Distribution", color: "#0891b2", icon: "boxes", size: "lg" },
  { value: "DETAILLANT", label: "Détaillant", plural: "Détaillants", group: "Commerce de détail", color: "#a855f7", icon: "store", size: "md" },
  { value: "KIOSQUE", label: "Kiosque / tabac", plural: "Kiosques", group: "Commerce de détail", color: "#65a30d", icon: "newspaper", size: "sm" },
  { value: "HOTEL", label: "Hôtel", plural: "Hôtels", group: "Cafés, hôtels, restaurants", color: "#db2777", icon: "hotel", size: "md" },
  { value: "RESTAURANT", label: "Restaurant", plural: "Restaurants", group: "Cafés, hôtels, restaurants", color: "#ea580c", icon: "utensils", size: "md" },
  { value: "CAFE", label: "Café / salon de thé", plural: "Cafés", group: "Cafés, hôtels, restaurants", color: "#b45309", icon: "coffee", size: "sm" },
  { value: "PATISSERIE", label: "Pâtisserie / boulangerie", plural: "Pâtisseries", group: "Cafés, hôtels, restaurants", color: "#e11d48", icon: "croissant", size: "sm" },
  { value: "PHARMACIE", label: "Pharmacie / parapharmacie", plural: "Pharmacies", group: "Autres", color: "#0d9488", icon: "pill", size: "sm" },
  { value: "SOCIETE", label: "Société / collectivité", plural: "Sociétés", group: "Autres", color: "#475569", icon: "building", size: "md" },
  { value: "PARTICULIER", label: "Particulier", plural: "Particuliers", group: "Autres", color: "#94a3b8", icon: "user", size: "sm" },
]

const BY_VALUE = new Map(CUSTOMER_TYPES.map((type) => [type.value, type]))

export function customerType(value: string | null | undefined): CustomerType {
  return BY_VALUE.get(value || "") ?? { ...BY_VALUE.get("DETAILLANT")!, value: value || "DETAILLANT", label: value || "Détaillant" }
}

export const CUSTOMER_TYPE_GROUPS = ["Distribution", "Commerce de détail", "Cafés, hôtels, restaurants", "Autres"] as const
