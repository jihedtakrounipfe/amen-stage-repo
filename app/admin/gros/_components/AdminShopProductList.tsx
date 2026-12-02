"use client"

import { useMemo, useState } from "react"
import { Search, X } from "lucide-react"
import { AdminShopProductsTable } from "./AdminShopProductsTable"

export type AdminShopProductListItem = {
  id: string
  name: string
  categoryLabel: string
  moq: number
  priceTnd: number
  isActive: boolean
}

export function AdminShopProductList({
  products,
  basePath,
  channelLabel,
  emptyMessage,
}: {
  products: AdminShopProductListItem[]
  basePath: string
  channelLabel: string
  emptyMessage: string
}) {
  const [query, setQuery] = useState("")

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return products
    return products.filter((product) => {
      const haystack = [product.name, product.id, product.categoryLabel].join(" ").toLowerCase()
      return haystack.includes(term)
    })
  }, [products, query])

  const noMatchMessage = query.trim()
    ? "Aucun produit correspondant à votre recherche."
    : emptyMessage

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par nom, référence ou catégorie…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-10 text-sm transition focus:border-[#fd5300]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#fd5300]/15"
              aria-label="Rechercher un produit"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Effacer la recherche"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>
          <p className="text-sm text-slate-500 tabular-nums">
            <span className="font-semibold text-[#020d1e]">{filtered.length}</span>
            <span className="text-slate-400"> / {products.length}</span> produit(s)
          </p>
        </div>
      </div>

      <AdminShopProductsTable
        products={filtered}
        basePath={basePath}
        channelLabel={channelLabel}
        emptyMessage={noMatchMessage}
      />
    </div>
  )
}
