/**
 * Cartons et pièces.
 *
 * - Le stock est compté en pièces (la plus petite unité vendable).
 * - Les prix et le prix de revient de l'article sont saisis par carton (le colis acheté).
 *   Avec 1 pièce par carton, carton = pièce : rien ne change pour les articles simples.
 * - Le prix d'une pièce est calculé : prix du carton ÷ pièces par carton, plus une majoration facultative.
 * - Chaque ligne de vente ou d'achat garde son conditionnement (`packSize` = pièces par quantité facturée),
 *   donc le total facturé reste exact et le stock bouge du bon nombre de pièces.
 */

export type SaleUnit = "CARTON" | "UNIT"

export type Packaged = {
  unitsPerCarton?: number | null
  unitPremiumBp?: number | null
  unitSale?: boolean | null
}

export function perCarton(product: Packaged) {
  return Math.max(1, Math.round(product.unitsPerCarton ?? 1))
}

/** L'article se vend-il aussi à la pièce ? */
export function sellsByUnit(product: Packaged) {
  return perCarton(product) > 1 && product.unitSale !== false
}

export function packSizeFor(product: Packaged, unit: SaleUnit | null | undefined) {
  return unit === "UNIT" ? 1 : perCarton(product)
}

/** Prix d'une pièce à partir du prix du carton. */
export function unitPriceOf(cartonMillimes: number, product: Packaged) {
  const per = perCarton(product)
  if (per === 1) return cartonMillimes
  return Math.round(((cartonMillimes / per) * (10_000 + Math.max(0, product.unitPremiumBp ?? 0))) / 10_000)
}

/** Prix de la quantité vendue (carton ou pièce). */
export function priceIn(cartonMillimes: number, product: Packaged, unit: SaleUnit | null | undefined) {
  return unit === "UNIT" ? unitPriceOf(cartonMillimes, product) : cartonMillimes
}

/** Prix de revient de la quantité vendue (sans majoration : c'est un coût). */
export function costIn(cartonCostMillimes: number, product: Packaged, packSize: number) {
  const per = perCarton(product)
  return packSize === per ? cartonCostMillimes : Math.round((cartonCostMillimes * packSize) / per)
}

/** 30 pièces avec 12 par carton → { cartons: 2, units: 6 }. */
export function splitUnits(pieces: number, product: Packaged) {
  const per = perCarton(product)
  const sign = pieces < 0 ? -1 : 1
  const abs = Math.abs(pieces)
  return { cartons: sign * Math.floor(abs / per), units: sign * (abs % per) }
}

/** « 2 ct + 6 pc », « 2 ct », « 6 pc » ; simplement « 5 » pour un article sans pièces. */
export function formatUnits(pieces: number, product: Packaged) {
  const per = perCarton(product)
  if (per === 1) return pieces.toLocaleString("fr-FR")
  const { cartons, units } = splitUnits(pieces, product)
  if (!cartons) return `${units} pc`
  if (!units) return `${cartons} ct`
  return `${cartons} ct + ${Math.abs(units)} pc`
}

/** Libellé de ligne : « Eau 1,5 L · carton de 6 » ou « Eau 1,5 L · à la pièce ». */
export function lineLabel(name: string, product: Packaged, packSize: number) {
  const per = perCarton(product)
  if (per === 1) return name
  return packSize === 1 ? `${name} · à la pièce` : `${name} · carton de ${packSize}`
}

/** Quantité en cartons (décimale) d'un nombre de pièces, pour les objectifs et rapports. */
export function cartonsOf(pieces: number, product: Packaged) {
  return pieces / perCarton(product)
}

/** Valeur d'un stock en pièces au prix (ou coût) d'un carton. */
export function valueOf(pieces: number, cartonMillimes: number, product: Packaged) {
  return Math.round((pieces * cartonMillimes) / perCarton(product))
}
