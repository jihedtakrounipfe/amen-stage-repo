export const TUNISIA_GOVERNORATES = [
  "Tunis",
  "Ariana",
  "Ben Arous",
  "Manouba",
  "Nabeul",
  "Zaghouan",
  "Bizerte",
  "Béja",
  "Jendouba",
  "Kef",
  "Siliana",
  "Sousse",
  "Monastir",
  "Mahdia",
  "Sfax",
  "Kairouan",
  "Kasserine",
  "Sidi Bouzid",
  "Gabès",
  "Medenine",
  "Tataouine",
  "Gafsa",
  "Tozeur",
  "Kebili",
] as const

export const CARS_BODY_TYPES = [
  "citadine",
  "berline",
  "suv",
  "4x4",
  "break",
  "coupe",
  "monospace",
  "utilitaire",
] as const

export const CARS_POPULAR_BRANDS = [
  "Peugeot",
  "Renault",
  "Volkswagen",
  "Kia",
  "Hyundai",
  "Toyota",
  "Mercedes",
  "BMW",
  "Fiat",
  "Citroen",
  "Seat",
  "Audi",
]

export type CarsListingMeta = {
  governorate: string | null
  bodyType: string | null
}

export function getCarsListingMeta(technicalInfo: unknown): CarsListingMeta {
  const info =
    technicalInfo && typeof technicalInfo === "object"
      ? (technicalInfo as Record<string, unknown>)
      : {}
  return {
    governorate: typeof info.governorate === "string" && info.governorate ? info.governorate : null,
    bodyType: typeof info.bodyType === "string" && info.bodyType ? info.bodyType : null,
  }
}

export function buildCarsTechnicalInfo(
  previous: unknown,
  governorate: string | null,
  bodyType: string | null,
) {
  const info =
    previous && typeof previous === "object" ? { ...(previous as Record<string, unknown>) } : {}
  if (governorate) info.governorate = governorate
  else delete info.governorate
  if (bodyType) info.bodyType = bodyType
  else delete info.bodyType
  return info
}
