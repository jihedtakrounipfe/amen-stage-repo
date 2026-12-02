import Link from "next/link"
import { Inbox, Megaphone, MessageSquare, Plus, ShoppingBag } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { listAmenShopRequests } from "@/app/actions/amen-shop-request"
import {
  AdminPanel,
  AdminQuickAction,
  AdminStatCard,
} from "../_components/admin-shop-ui"
import { ShopRequestStatusSelect } from "../_components/ShopRequestStatusSelect"

export const dynamic = "force-dynamic"

export default async function AdminAmenShopRetailDashboard() {
  await requirePermission("amen:gros:read")

  const [productCount, activeProducts, reviewCount, pendingReviews, orders] = await Promise.all([
    prisma.amenShopProduct.count({ where: { channel: "retail" } }),
    prisma.amenShopProduct.count({ where: { channel: "retail", isActive: true } }),
    prisma.shopProductReview.count(),
    prisma.shopProductReview.count({ where: { isActive: true } }),
    listAmenShopRequests("retail"),
  ])

  const newOrders = orders.filter((row) => row.status === "NEW").length

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Vente au détail</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#020d1e] md:text-3xl">Tableau de bord détail</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          Produits au détail, avis clients et commandes panier — séparé du gros.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          title="Produits détail actifs"
          value={`${activeProducts}/${productCount}`}
          href="/admin/gros/detail/produits"
          icon={ShoppingBag}
        />
        <AdminStatCard
          title="Avis visibles"
          value={`${pendingReviews}/${reviewCount}`}
          href="/admin/gros/detail/avis"
          icon={MessageSquare}
        />
        <AdminStatCard
          title="Commandes nouvelles"
          value={String(newOrders)}
          href="/admin/gros/detail/commandes"
          icon={Inbox}
          hint={newOrders > 0 ? "À traiter" : "Aucune nouvelle"}
        />
        <AdminStatCard title="Total commandes" value={String(orders.length)} href="/admin/gros/detail/commandes" icon={Inbox} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminQuickAction href="/admin/gros/detail/produits/new" label="Nouveau produit détail" icon={Plus} />
        <AdminQuickAction href="/admin/gros/annonces" label="Annonces accueil" icon={Megaphone} />
        <AdminQuickAction href="/admin/gros/detail/commandes" label="Commandes panier" icon={Inbox} />
      </div>

      <AdminPanel
        title="Dernières commandes panier"
        action={
          <Link href="/admin/gros/detail/commandes" className="text-sm font-medium text-[#fd5300] hover:underline">
            Tout voir
          </Link>
        }
      >
        <div className="divide-y divide-slate-100">
          {orders.slice(0, 5).map((row) => {
            const meta = (row.metadata || {}) as { product?: string; quantity?: string; productId?: string }
            return (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-medium text-[#020d1e]">{meta.product || meta.productId || row.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {row.name} · {row.createdAt.toLocaleString("fr-FR")}
                    {meta.quantity ? ` · Qté ${meta.quantity}` : ""}
                  </p>
                </div>
                <ShopRequestStatusSelect id={row.id} status={row.status} />
              </div>
            )
          })}
          {!orders.length ? <p className="px-5 py-8 text-sm text-slate-500">Aucune commande panier.</p> : null}
        </div>
      </AdminPanel>
    </div>
  )
}
