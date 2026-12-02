import Link from "next/link"
import { Pencil } from "lucide-react"
import type { AdminShopProductListItem } from "./AdminShopProductList"
import { AdminEmptyState } from "./admin-shop-ui"

export function AdminShopProductsTable({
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
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
      {products.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Produit</th>
                <th className="px-5 py-3.5">Catégorie</th>
                <th className="px-5 py-3.5">Prix TND</th>
                <th className="px-5 py-3.5">MOQ</th>
                <th className="px-5 py-3.5">Statut</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((product) => (
                <tr key={product.id} className="transition hover:bg-slate-50/80">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-[#020d1e]">{product.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-400">{product.id}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{product.categoryLabel}</td>
                  <td className="px-5 py-3.5 font-medium tabular-nums text-slate-700">{product.priceTnd}</td>
                  <td className="px-5 py-3.5 tabular-nums text-slate-600">{product.moq}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={
                        product.isActive
                          ? "inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                          : "inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                      }
                    >
                      {product.isActive ? "Actif" : "Masqué"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`${basePath}/${product.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#fd5300] transition hover:bg-[#fd5300]/8"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Modifier
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AdminEmptyState message={emptyMessage} />
      )}
      <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">Canal : {channelLabel}</p>
    </div>
  )
}
