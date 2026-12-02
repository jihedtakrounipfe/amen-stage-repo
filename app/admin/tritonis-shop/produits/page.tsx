import Link from "next/link"
import { Plus } from "lucide-react"
import { listTritonisShopAdminProducts } from "@/app/actions/tritonis-shop-admin"
import { getLocalizedText } from "@/lib/i18n"
import { formatTritonisShopPrice } from "@/lib/tritonis-shop-catalog"
import type { Prisma } from "@prisma/client"

export const dynamic = "force-dynamic"

export default async function TritonisShopProductsAdminPage() {
  const products = await listTritonisShopAdminProducts()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Produits</h1>
          <p className="mt-2 text-sm text-slate-500">{products.length} article(s) dans le catalogue.</p>
        </div>
        <Link
          href="/admin/tritonis-shop/produits/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#f05a28] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          Nouveau produit
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3">Produit</th>
              <th className="px-4 py-3">Catégorie</th>
              <th className="px-4 py-3">Prix</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Origine</th>
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {products.map((product) => (
              <tr key={product.id}>
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                  <Link href={`/admin/tritonis-shop/produits/${product.id}`} className="hover:text-[#f05a28]">
                    {getLocalizedText(product.name as Prisma.JsonValue, "fr")}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{product.categorySlug}</td>
                <td className="px-4 py-3">
                  {formatTritonisShopPrice(product.price, product.currency, "fr")}
                </td>
                <td className="px-4 py-3">{product.stockQty}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{product.origin || "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      product.isActive
                        ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                        : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                    }
                  >
                    {product.isActive ? "Actif" : "Masqué"}
                  </span>
                </td>
              </tr>
            ))}
            {!products.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Aucun produit. Exécutez le seed ou ajoutez des articles depuis le back-office.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
