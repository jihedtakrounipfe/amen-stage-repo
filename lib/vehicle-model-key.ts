/**
 * Marque et modèle servent de clé de rattachement entre un véhicule et ses
 * versions. Faute d'identifiant partagé, la comparaison doit être insensible
 * à la casse et aux espaces superflus.
 */

export function normalizeVehicleKey(value: string | null | undefined): string {
  if (!value) return ""
  return value.normalize("NFKC").replace(/\s+/g, " ").trim()
}

export function vehicleKeyEquals(a: string | null | undefined, b: string | null | undefined): boolean {
  return normalizeVehicleKey(a).toLowerCase() === normalizeVehicleKey(b).toLowerCase()
}

export function sameVehicleModel(
  a: { brand?: string | null; model?: string | null },
  b: { brand?: string | null; model?: string | null },
): boolean {
  return vehicleKeyEquals(a.brand, b.brand) && vehicleKeyEquals(a.model, b.model)
}
