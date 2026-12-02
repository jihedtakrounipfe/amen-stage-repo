import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, TradingStrategyType } from "@prisma/client"
import { Plus, Play } from "lucide-react"
import { ExecuteStrategyButton } from "./_components/ExecuteStrategyButton"

export default async function TradingAutoPage() {
  await requirePermission("trading:trading_auto:read")

  const strategies = await prisma.tradingStrategy.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    orderBy: { createdAt: "desc" },
  })

  const stats = {
    total: strategies.length,
    active: strategies.filter((s) => s.isActive).length,
    autoExecute: strategies.filter((s) => s.autoExecute).length,
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Trading Auto
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des stratégies de trading automatisé
          </p>
        </div>
        <Link href="/admin/trading/trading-auto/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouvelle stratégie
          </button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Total stratégies</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.total}</div>
        </div>
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Actives</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.active}</div>
        </div>
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Auto-exécution</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.autoExecute}</div>
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Nom
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Performance
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {strategies.map((strategy) => {
                const metrics = (strategy.performanceMetrics as any) || {}
                return (
                  <tr key={strategy.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{strategy.name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                        {strategy.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            strategy.isActive
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
                          }`}
                        >
                          {strategy.isActive ? "Active" : "Inactive"}
                        </span>
                        {strategy.autoExecute && (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]">
                            Auto
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 dark:text-slate-400">
                      {metrics.executionCount ? `${metrics.executionCount} exécutions` : "Aucune"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <ExecuteStrategyButton strategyId={strategy.id} isActive={strategy.isActive} />
                        <Link
                          href={`/admin/trading/trading-auto/${strategy.id}`}
                          className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
                        >
                          Voir
                        </Link>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {strategies.length === 0 && (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400">Aucune stratégie trouvée</p>
          </div>
        )}
      </div>
    </div>
  )
}

