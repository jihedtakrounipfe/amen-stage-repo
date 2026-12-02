/** Lignes d'une pièce de vente ou d'un avoir, telles qu'enregistrées (quantité dans le conditionnement de la ligne). */
export type MovedLine = { productId: string | null; qty: number; packSize: number; unitHtMillimes: number; label?: string; vatBp?: number }

export type Returnable = {
  productId: string
  label: string
  vatBp: number
  /** Pièces encore retournables (vendues moins déjà reprises par des avoirs). */
  pieces: number
  /** Pièces vendues au départ. */
  soldPieces: number
  /** Conditionnement principal de la vente d'origine (1 = pièce, N = carton de N). */
  packSize: number
  /** Prix HT d'origine par conditionnement vendu (exact, sans arrondi), et prix moyen à la pièce. */
  priceByPack: Record<number, number>
  piecePriceMillimes: number
}

/**
 * Ce qui peut encore revenir d'une pièce : par article, pièces vendues moins pièces déjà reprises,
 * au prix de la vente d'origine (jamais au prix catalogue du jour).
 */
export function returnableLines(sold: MovedLine[], returned: MovedLine[]): Returnable[] {
  const rows = new Map<string, Returnable & { value: number; packPieces: Map<number, number> }>()
  for (const line of sold) {
    if (!line.productId || line.qty <= 0) continue
    const pack = Math.max(1, line.packSize)
    const row =
      rows.get(line.productId) ??
      {
        productId: line.productId,
        label: line.label ?? "",
        vatBp: line.vatBp ?? 0,
        pieces: 0,
        soldPieces: 0,
        packSize: pack,
        priceByPack: {},
        piecePriceMillimes: 0,
        value: 0,
        packPieces: new Map<number, number>(),
      }
    row.soldPieces += line.qty * pack
    row.value += line.qty * line.unitHtMillimes
    row.priceByPack[pack] ??= line.unitHtMillimes
    row.packPieces.set(pack, (row.packPieces.get(pack) ?? 0) + line.qty * pack)
    rows.set(line.productId, row)
  }
  for (const line of returned) {
    const row = line.productId ? rows.get(line.productId) : undefined
    if (row) row.pieces -= Math.max(0, line.qty) * Math.max(1, line.packSize)
  }
  return [...rows.values()].map(({ value, packPieces, ...row }) => ({
    ...row,
    // Conditionnement le plus vendu : celui proposé par défaut pour le retour.
    packSize: [...packPieces.entries()].sort((a, b) => b[1] - a[1])[0][0],
    pieces: Math.max(0, row.soldPieces + row.pieces),
    piecePriceMillimes: row.soldPieces ? Math.round(value / row.soldPieces) : 0,
  }))
}

/** Prix HT d'origine pour un retour dans le conditionnement `pack` : exact si la vente avait ce conditionnement. */
export function returnPrice(row: Pick<Returnable, "priceByPack" | "piecePriceMillimes">, pack: number) {
  return row.priceByPack[pack] ?? Math.round(row.piecePriceMillimes * pack)
}

export const RETURN_REASONS = [
  "Invendu repris",
  "Article abîmé",
  "Article périmé",
  "Erreur de livraison",
  "Erreur de prix",
  "Geste commercial",
  "Autre",
] as const
