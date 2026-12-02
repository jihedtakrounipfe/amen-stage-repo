import Link from "next/link"
import { Inbox, Megaphone, Package, Plus } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { listAmenShopRequests } from "@/app/actions/amen-shop-request"
import {
  AdminPanel,
  AdminQuickAction,
  AdminStatCard,
} from "./_components/admin-shop-ui"
import { ShopRequestStatusSelect } from "./_components/ShopRequestStatusSelect"
export const dynamic = "force-dynamic"

export default async function AdminAmenShopWholesaleDashboard() {
  await requirePermission("amen:gros:read")

  const [productCount, activeProducts, requests] = await Promise.all([
    prisma.amenShopProduct.count({ where: { channel: "wholesale" } }),
    prisma.amenShopProduct.count({ where: { channel: "wholesale", isActive: true } }),
    listAmenShopRequests("wholesale"),
  ])

  const newRequests = requests.filter((row) => row.status === "NEW").length

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Vente en gros</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#020d1e] md:text-3xl">Tableau de bord gros</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          Catalogue professionnel, catégories et demandes de devis — sans mélange avec le détail.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AdminStatCard
          title="Produits gros actifs"
          value={`${activeProducts}/${productCount}`}
          href="/admin/gros/produits"
          icon={Package}
        />
        <AdminStatCard
          title="Devis nouveaux"
          value={String(newRequests)}
          href="/admin/gros/demandes"
          icon={Inbox}
          hint={newRequests > 0 ? "À traiter" : "Aucune nouvelle"}
        />
        <AdminStatCard title="Total devis" value={String(requests.length)} href="/admin/gros/demandes" icon={Inbox} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminQuickAction href="/admin/gros/produits/new" label="Nouveau produit gros" icon={Plus} />
        <AdminQuickAction href="/admin/gros/annonces" label="Annonces accueil" icon={Megaphone} />
        <AdminQuickAction href="/admin/gros/demandes" label="Demandes de devis" icon={Inbox} />
      </div>

      <AdminPanel
        title="Dernières demandes de devis"
        action={
          <Link href="/admin/gros/demandes" className="text-sm font-medium text-[#fd5300] hover:underline">
            Tout voir
          </Link>
        }
      >
        <RequestPreview requests={requests} />
      </AdminPanel>
    </div>
  )}

function RequestPreview({
  requests,
}: {
  requests: Awaited<ReturnType<typeof listAmenShopRequests>>
}) {
  return (
    <div className="divide-y divide-slate-100">
      {requests.slice(0, 5).map((row) => {
        const meta = (row.metadata || {}) as { product?: string; company?: string; productId?: string }
        return (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="font-medium text-[#020d1e]">{meta.product || meta.productId || row.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {row.name}
                {meta.company ? ` · ${meta.company}` : ""} · {row.createdAt.toLocaleString("fr-FR")}
              </p>
            </div>
            <ShopRequestStatusSelect id={row.id} status={row.status} />
          </div>
        )
      })}
      {!requests.length ? <p className="px-5 py-8 text-sm text-slate-500">Aucune demande de devis.</p> : null}
    </div>
  )
}