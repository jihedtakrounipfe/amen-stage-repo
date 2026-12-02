import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, SaleType } from "@prisma/client"
import { Plus } from "lucide-react"

export default async function VentesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>
}) {
  await requirePermission("trading:ventes:read")

  const params = await searchParams
  const where: any = { businessUnit: BusinessUnit.TRADING }
  if (params.type) {
    where.saleType = params.type as SaleType
  }

  const sales = await prisma.sale.findMany({
    where,
    include: {
      client: { select: { id: true, name: true, email: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
      product: { select: { id: true, name: true, type: true } },
      partner: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  const directSales = await prisma.sale.count({
    where: { businessUnit: BusinessUnit.TRADING, saleType: SaleType.DIRECTE },
  })

  const triangularSales = await prisma.sale.count({
    where: { businessUnit: BusinessUnit.TRADING, saleType: SaleType.TRIANGULAIRE },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Ventes
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des ventes directes et triangulaires
          </p>
        </div>
        <Link href="/admin/trading/ventes/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouvelle vente
          </button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/admin/trading/ventes?type=DIRECTE"
          className={`p-4 rounded-lg border ${
            params.type === "DIRECTE"
              ? "border-[#3E4E6F] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)]"
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          }`}
        >
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Ventes directes</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{directSales}</div>
        </Link>
        <Link
          href="/admin/trading/ventes?type=TRIANGULAIRE"
          className={`p-4 rounded-lg border ${
            params.type === "TRIANGULAIRE"
              ? "border-[#3E4E6F] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)]"
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          }`}
        >
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Trading triangulaire</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{triangularSales}</div>
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Numéro
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Produit
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Montant
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {sales.map((sale) => (
                <tr key={sale.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {sale.saleNumber}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      sale.saleType === "DIRECTE"
                        ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                        : "bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]"
                    }`}>
                      {sale.saleType}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-slate-900 dark:text-slate-100">
                      {sale.client.name || sale.client.email}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-slate-900 dark:text-slate-100">
                      {sale.vehicle
                        ? `${sale.vehicle.brand} ${sale.vehicle.model} ${sale.vehicle.year}`
                        : sale.product
                        ? sale.product.name
                        : "-"}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {sale.amount.toFixed(2)} {sale.currency}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 dark:text-slate-400">
                    {new Date(sale.saleDate).toLocaleDateString("fr-FR")}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <Link
                      href={`/admin/trading/ventes/${sale.id}`}
                      className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
                    >
                      Voir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {sales.length === 0 && (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400">Aucune vente trouvée</p>
          </div>
        )}
      </div>
    </div>
  )
}

