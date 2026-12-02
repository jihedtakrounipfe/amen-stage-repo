import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { UserRole } from "@prisma/client"
import Link from "next/link"
import { Mail, User as UserIcon, ShoppingBag, FileText, Receipt } from "lucide-react"

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:users:read")
  const { id } = await params

  const client = await prisma.user.findUnique({
    where: { id, role: UserRole.CLIENT },
    include: {
      sales: {
        include: {
          vehicle: { select: { id: true, brand: true, model: true, year: true } },
          product: { select: { id: true, name: true } },
        },
        orderBy: { saleDate: "desc" },
        take: 20,
      },
      invoices: {
        orderBy: { issueDate: "desc" },
        take: 20,
      },
      quotes: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      _count: {
        select: {
          sales: true,
          invoices: true,
          quotes: true,
          orders: true,
        },
      },
    },
  })

  if (!client) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Client introuvable</p>
          <Link href="/admin/trading/clients" className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block">
            Retour à la liste
          </Link>
        </div>
      </div>
    )
  }

  const totalRevenue = client.sales.reduce((sum, sale) => sum + sale.amount, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-gradient-to-r from-[#3E4E6F] to-[#5A6A8F] flex items-center justify-center text-white text-2xl font-semibold">
            {client.name ? client.name.charAt(0).toUpperCase() : client.email.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
              {client.name || "Client sans nom"}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium flex items-center gap-2">
              <Mail className="h-4 w-4" />
              {client.email}
            </p>
          </div>
        </div>
        <Link
          href="/admin/trading/clients"
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-4">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Ventes</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{client._count.sales}</div>
        </div>
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-4">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Factures</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{client._count.invoices}</div>
        </div>
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-4">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Devis</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{client._count.quotes}</div>
        </div>
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-4">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Revenus total</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {totalRevenue.toLocaleString("fr-FR")} USD
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" />
              Ventes récentes
            </h2>
          </div>
          <div className="p-6">
            {client.sales.length > 0 ? (
              <div className="space-y-3">
                {client.sales.map((sale) => (
                  <Link
                    key={sale.id}
                    href={`/admin/trading/ventes/${sale.id}`}
                    className="block p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{sale.saleNumber}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {sale.vehicle
                            ? `${sale.vehicle.brand} ${sale.vehicle.model} ${sale.vehicle.year}`
                            : sale.product
                              ? sale.product.name
                              : "Produit"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {sale.amount.toLocaleString("fr-FR")} {sale.currency}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {new Date(sale.saleDate).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">Aucune vente</p>
            )}
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Factures récentes
            </h2>
          </div>
          <div className="p-6">
            {client.invoices.length > 0 ? (
              <div className="space-y-3">
                {client.invoices.map((invoice) => (
                  <Link
                    key={invoice.id}
                    href={`/admin/trading/facturation/factures/${invoice.id}`}
                    className="block p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{invoice.number}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {new Date(invoice.issueDate).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {invoice.amount.toLocaleString("fr-FR")} {invoice.currency}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{invoice.status}</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">Aucune facture</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}


