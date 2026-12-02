/** Couverture : clients touchés / portefeuille, et par produit. */

export function coverageRateBp(touched: number, base: number) {
  if (base <= 0) return 0
  return Math.round((touched * 10_000) / base)
}

export type ProductCoverageRow = {
  productId: string
  name: string
  buyers: number
  qty: number
  htMillimes: number
  marginMillimes: number
  coverageBp: number
}

export function productCoverage(
  products: Array<{ id: string; name: string }>,
  lines: Array<{ productId: string | null; customerId: string | null; qty: number; htMillimes: number; marginMillimes: number }>,
  activeCustomerCount: number,
): ProductCoverageRow[] {
  const byProduct = new Map<string, { buyers: Set<string>; qty: number; ht: number; margin: number }>()
  for (const line of lines) {
    if (!line.productId) continue
    const row = byProduct.get(line.productId) ?? { buyers: new Set<string>(), qty: 0, ht: 0, margin: 0 }
    if (line.customerId) row.buyers.add(line.customerId)
    row.qty += line.qty
    row.ht += line.htMillimes
    row.margin += line.marginMillimes
    byProduct.set(line.productId, row)
  }
  return products
    .map((product) => {
      const row = byProduct.get(product.id)
      const buyers = row?.buyers.size ?? 0
      return {
        productId: product.id,
        name: product.name,
        buyers,
        qty: row?.qty ?? 0,
        htMillimes: row?.ht ?? 0,
        marginMillimes: row?.margin ?? 0,
        coverageBp: coverageRateBp(buyers, activeCustomerCount),
      }
    })
    .filter((row) => row.qty > 0 || row.buyers > 0)
    .sort((a, b) => b.marginMillimes - a.marginMillimes || b.buyers - a.buyers)
}

export function agingBucket(dueDate: Date | null, now = new Date()) {
  if (!dueDate) return "sans"
  if (dueDate.getTime() >= now.getTime()) return "a_echoir"
  const days = Math.floor((now.getTime() - dueDate.getTime()) / 86_400_000)
  if (days <= 30) return "j30"
  if (days <= 60) return "j60"
  if (days <= 90) return "j90"
  return "j90plus"
}

export function clientHealth(input: { rating: number; overdueMillimes: number; oldestDays: number | null }) {
  if (input.overdueMillimes > 0 && (input.oldestDays ?? 0) > 60) return "Fragile"
  if (input.overdueMillimes > 0) return "À relancer"
  if (input.rating >= 4) return "Bon"
  if (input.rating <= 2) return "À surveiller"
  return "Stable"
}
