/** Calculs de l'arrêté de caisse vendeur (purs, testables). */

export type Move = { kind: string; amountMillimes: number }

/**
 * Ce que le vendeur doit avoir en poche : fond de caisse + espèces encaissées − versements − petites dépenses
 * − manques constatés + excès constatés.
 */
export function pocketOf(moves: Move[], cashSalesMillimes: number) {
  const sum = (kind: string) => moves.filter((move) => move.kind === kind).reduce((total, move) => total + move.amountMillimes, 0)
  return sum("FLOAT") + cashSalesMillimes - sum("REMITTANCE") - sum("PETTY") - sum("SHORTAGE") + sum("SURPLUS")
}

/** Écart d'un comptage : négatif = manque, positif = excès. */
export function countGap(expectedMillimes: number, countedMillimes: number) {
  return countedMillimes - expectedMillimes
}
