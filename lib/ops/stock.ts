export type StockRow = { onHand: number; reserved: number }

export function available(row: StockRow): number {
  return row.onHand - row.reserved
}

/** Le site ne voit que le dépôt. Le stock voiture est déjà sorti et garanti au vendeur. */
export function webAvailable(depot: StockRow): number {
  return Math.max(0, available(depot))
}

export function transferToVan(depot: StockRow, van: StockRow, qty: number): { depot: StockRow; van: StockRow } {
  const q = Math.round(qty)
  if (q <= 0) throw new Error("Quantité invalide")
  if (available(depot) < q) throw new Error("Stock dépôt insuffisant")
  return {
    depot: { onHand: depot.onHand - q, reserved: depot.reserved },
    van: { onHand: van.onHand + q, reserved: van.reserved },
  }
}

export function returnFromVan(depot: StockRow, van: StockRow, qty: number): { depot: StockRow; van: StockRow } {
  const q = Math.round(qty)
  if (q <= 0) throw new Error("Quantité invalide")
  if (available(van) < q) throw new Error("Stock voiture insuffisant")
  return {
    depot: { onHand: depot.onHand + q, reserved: depot.reserved },
    van: { onHand: van.onHand - q, reserved: van.reserved },
  }
}

export function sellFromLocation(row: StockRow, qty: number): StockRow {
  const q = Math.round(qty)
  if (q <= 0) throw new Error("Quantité invalide")
  if (available(row) < q) throw new Error("Stock insuffisant")
  return { onHand: row.onHand - q, reserved: row.reserved }
}

export function reserveWeb(depot: StockRow, qty: number): StockRow {
  const q = Math.round(qty)
  if (q <= 0) throw new Error("Quantité invalide")
  if (available(depot) < q) throw new Error("Stock web insuffisant")
  return { onHand: depot.onHand, reserved: depot.reserved + q }
}

export function releaseWeb(depot: StockRow, qty: number): StockRow {
  const q = Math.round(qty)
  if (q <= 0) throw new Error("Quantité invalide")
  if (depot.reserved < q) throw new Error("Réserve insuffisante")
  return { onHand: depot.onHand, reserved: depot.reserved - q }
}

export function consumeWebReservation(depot: StockRow, qty: number): StockRow {
  const released = releaseWeb(depot, qty)
  return sellFromLocation(released, qty)
}

export type LocalStock = { productId: string; locationId: string; onHand: number; reserved: number }

/** Décrémente le stock déjà chargé dans la voiture, sans appel réseau. */
export function consumeLocalStock(rows: LocalStock[], locationId: string, lines: Array<{ productId: string; qty: number }>): LocalStock[] {
  const next = rows.map((row) => ({ ...row }))
  for (const line of lines) {
    const row = next.find((item) => item.productId === line.productId && item.locationId === locationId)
    if (!row || available(row) < line.qty) throw new Error("Stock voiture insuffisant")
    row.onHand -= line.qty
  }
  return next
}

export function nextAverageCost(onHand: number, costMillimes: number, inQty: number, inValueMillimes: number): number {
  const qty = onHand + inQty
  if (qty <= 0) return 0
  const value = onHand * costMillimes + inValueMillimes
  return Math.round(value / qty)
}
