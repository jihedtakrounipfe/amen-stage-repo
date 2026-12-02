export type PurchaseLineInput = {
  qty: number
  /** Prix unitaire en devise, × 1 000 (3 décimales). */
  unitForeignMilli: number
}

export type LandedLine = {
  qty: number
  goodsMillimes: number
  feeMillimes: number
  landedMillimes: number
  landedUnitMillimes: number
}

/**
 * Achat en devise converti en TND, plus frais (fret, douane, autres) répartis au prorata de la valeur.
 * fxMillimesPerUnit = millimes TND pour 1 unité de devise (1 USD = 3,100 TND → 3100).
 */
export function landPurchase(
  lines: PurchaseLineInput[],
  fxMillimesPerUnit: number,
  feesMillimes: number,
): { lines: LandedLine[]; goodsMillimes: number; landedMillimes: number } {
  const goods = lines.map((line) => {
    const qty = Math.max(0, Math.round(line.qty))
    const goodsMillimes = Math.round((qty * line.unitForeignMilli * fxMillimesPerUnit) / 1000)
    return { qty, goodsMillimes }
  })
  const goodsTotal = goods.reduce((sum, line) => sum + line.goodsMillimes, 0)
  const fees = Math.max(0, Math.round(feesMillimes))
  let allocated = 0
  const landed = goods.map((line, index) => {
    const isLast = index === goods.length - 1
    const fee = goodsTotal <= 0 ? 0 : isLast ? fees - allocated : Math.floor((fees * line.goodsMillimes) / goodsTotal)
    allocated += fee
    const landedMillimes = line.goodsMillimes + fee
    return {
      qty: line.qty,
      goodsMillimes: line.goodsMillimes,
      feeMillimes: fee,
      landedMillimes,
      landedUnitMillimes: line.qty > 0 ? Math.round(landedMillimes / line.qty) : 0,
    }
  })
  return {
    lines: landed,
    goodsMillimes: goodsTotal,
    landedMillimes: goodsTotal + fees,
  }
}
