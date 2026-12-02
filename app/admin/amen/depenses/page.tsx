import Link from "next/link"
import { getExpenses } from "@/app/actions/expense"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, ExpenseStatus } from "@prisma/client"
import { Plus, TrendingDown } from "lucide-react"
import { ExpenseActions } from "./ExpenseActions"

export default async function DepensesPage() {
  await requirePermission("amen:expenses:read")

  const result = await getExpenses({ businessUnit: BusinessUnit.AMEN })
  const expenses = result.expenses || []

  // Calcul des statistiques groupées par devise
  const statsByCurrency = expenses.reduce((acc, e) => {
    const currency = e.currency || "TND"
    if (!acc[currency]) {
      acc[currency] = { total: 0, pending: 0, paid: 0 }
    }
    acc[currency].total += e.amount
    if (e.status === ExpenseStatus.PENDING) {
      acc[currency].pending += e.amount
    } else if (e.status === ExpenseStatus.PAID) {
      acc[currency].paid += e.amount
    }
    return acc
  }, {} as Record<string, { total: number; pending: number; paid: number }>)

  // Obtenir la devise principale (celle avec le plus grand total) ou TND par défaut
  const mainCurrency = Object.keys(statsByCurrency).length > 0
    ? Object.entries(statsByCurrency).sort((a, b) => {
        const aTotal = (a[1] as { total: number; pending: number; paid: number }).total
        const bTotal = (b[1] as { total: number; pending: number; paid: number }).total
        return bTotal - aTotal
      })[0][0]
    : "TND"
  
  const total = statsByCurrency[mainCurrency]?.total || 0
  const pending = statsByCurrency[mainCurrency]?.pending || 0
  const paid = statsByCurrency[mainCurrency]?.paid || 0

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      TRANSPORT: "Transport",
      SUPPLIER: "Fournisseur",
      ADMINISTRATIVE: "Administratif",
      TAXES: "Taxes",
      RENT: "Loyer",
      UTILITIES: "Services",
      MARKETING: "Marketing",
      MAINTENANCE: "Maintenance",
      OTHER: "Autre",
    }
    return labels[category] || category
  }

  const getStatusBadge = (status: ExpenseStatus) => {
    const styles = {
      [ExpenseStatus.PENDING]: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
      [ExpenseStatus.PAID]: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
      [ExpenseStatus.CANCELLED]: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    }
    const labels = {
      [ExpenseStatus.PENDING]: "En attente",
      [ExpenseStatus.PAID]: "Payé",
      [ExpenseStatus.CANCELLED]: "Annulé",
    }
    return { style: styles[status] || "", label: labels[status] || status }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Dépenses
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des dépenses de l&apos;entreprise
          </p>
        </div>
        <Link href="/admin/amen/depenses/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amen-primary via-amen-primary-dark to-amen-primary-light hover:from-amen-primary-dark hover:via-amen-primary hover:to-amen-primary-dark text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouvelle dépense
          </button>
        </Link>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Total</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {total.toFixed(2)} {mainCurrency}
              </p>
            </div>
            <div className="p-3 bg-slate-100 dark:bg-slate-700 rounded-lg">
              <TrendingDown className="h-6 w-6 text-slate-600 dark:text-slate-400" />
            </div>
          </div>
        </div>
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">En attente</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {pending.toFixed(2)} {mainCurrency}
              </p>
            </div>
            <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
              <TrendingDown className="h-6 w-6 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
        </div>
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Payées</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
                {paid.toFixed(2)} {mainCurrency}
              </p>
            </div>
            <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <TrendingDown className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Tableau */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Numéro
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Catégorie
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Description
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Fournisseur
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Montant
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {expenses.map((expense) => {
                const statusBadge = getStatusBadge(expense.status)
                return (
                  <tr key={expense.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {expense.number}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 dark:text-slate-400">
                      {new Date(expense.expenseDate).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-slate-900 dark:text-slate-100">
                        {getCategoryLabel(expense.category)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-slate-900 dark:text-slate-100 max-w-xs truncate">
                        {expense.description}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        {expense.supplier?.name || "-"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {expense.amount.toFixed(2)} {expense.currency}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusBadge.style}`}>
                        {statusBadge.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <ExpenseActions expenseId={expense.id} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {expenses.length === 0 && (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400">Aucune dépense trouvée</p>
          </div>
        )}
      </div>
    </div>
  )
}
