import Link from "next/link"
import { ClipboardList, Flag, Package, Plus, Truck } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"

export const dynamic = "force-dynamic"

export default async function TritonisShopAdminDashboard() {
  await requirePermission("trading:shop:read")

  const [total, active, orders, shipping, openIssues] = await Promise.all([
    prisma.tritonisShopProduct.count(),
    prisma.tritonisShopProduct.count({ where: { isActive: true } }),
    prisma.tritonisShopOrder.count(),
    prisma.tritonisShopOrder.count({ where: { status: { in: ["SHIPPED", "IN_TRANSIT"] } } }),
    prisma.tritonisShopIssue.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
  ])

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Tritonis Shop</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          Tableau de bord
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          Catalogue — produits, commandes, stock et suivi de colis.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Package className="h-8 w-8 text-[#f05a28]" />
          <p className="mt-4 text-sm text-slate-500">Produits actifs</p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-white">{active}/{total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <ClipboardList className="h-8 w-8 text-[#f05a28]" />
          <p className="mt-4 text-sm text-slate-500">Commandes</p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-white">{orders}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Truck className="h-8 w-8 text-[#f05a28]" />
          <p className="mt-4 text-sm text-slate-500">En transit / expédiées</p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-white">{shipping}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Flag className="h-8 w-8 text-[#f05a28]" />
          <p className="mt-4 text-sm text-slate-500">Signalements ouverts</p>
          <p className="text-3xl font-semibold text-slate-900 dark:text-white">{openIssues}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/admin/tritonis-shop/produits"
          className="inline-flex items-center gap-2 rounded-lg bg-[#f05a28] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Package className="h-4 w-4" />
          Gérer les produits
        </Link>
        <Link
          href="/admin/tritonis-shop/commandes"
          className="inline-flex items-center gap-2 rounded-lg border border-[#f05a28] px-4 py-2.5 text-sm font-semibold text-[#f05a28]"
        >
          <ClipboardList className="h-4 w-4" />
          Commandes
        </Link>
        <Link
          href="/admin/tritonis-shop/signalements"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
        >
          <Flag className="h-4 w-4" />
          Signalements
        </Link>
        <Link
          href="/admin/tritonis-shop/produits/new"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
        >
          <Plus className="h-4 w-4" />
          Ajouter un produit
        </Link>
      </div>
    </div>
  )
}
