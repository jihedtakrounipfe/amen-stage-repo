import { updateTradingStrategy, deleteTradingStrategy, executeTradingStrategy } from "@/app/actions/trading-auto"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { TradingStrategyType } from "@prisma/client"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Play, Trash2 } from "lucide-react"

export default async function TradingStrategyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:trading_auto:read")

  const { id } = await params
  const strategy = await prisma.tradingStrategy.findUnique({
    where: { id },
  })

  if (!strategy) {
    redirect("/admin/trading/trading-auto")
  }

  const rules = (strategy.rules as any) || {}
  const metrics = (strategy.performanceMetrics as any) || {}

  async function update(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "")
    const type = String(formData.get("type")) as TradingStrategyType
    const isActive = formData.get("isActive") === "on"
    const autoExecute = formData.get("autoExecute") === "on"

    const newRules = {
      minAmount: formData.get("minAmount") ? parseFloat(String(formData.get("minAmount"))) : undefined,
      maxAmount: formData.get("maxAmount") ? parseFloat(String(formData.get("maxAmount"))) : undefined,
      conditions: formData.get("conditions") ? String(formData.get("conditions")) : undefined,
    }

    await updateTradingStrategy(id, {
      name,
      type,
      rules: newRules,
      isActive,
      autoExecute,
    })
  }

  async function deleteStrategy() {
    "use server"
    await deleteTradingStrategy(id)
    redirect("/admin/trading/trading-auto")
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            {strategy.name}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails et édition de la stratégie
          </p>
        </div>
        <div className="flex gap-2">
          <form action={executeTradingStrategy.bind(null, id)}>
            <button
              type="submit"
              disabled={!strategy.isActive}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Play className="h-4 w-4" />
              Exécuter
            </button>
          </form>
          <form action={deleteStrategy}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 border border-red-300 dark:border-red-600 bg-white dark:bg-slate-800 text-red-700 dark:text-red-400 text-sm font-medium rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
            >
              <Trash2 className="h-4 w-4" />
              Supprimer
            </button>
          </form>
          <Link
            href="/admin/trading/trading-auto"
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
          >
            Retour
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations</h2>
          </div>
          <div className="p-6">
            <form action={update} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Nom <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    defaultValue={strategy.name}
                    required
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="type"
                    defaultValue={strategy.type}
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                    required
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="TRIANGULAR">Triangulaire</option>
                    <option value="MIXED">Mixte</option>
                  </select>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="isActive"
                      id="isActive"
                      defaultChecked={strategy.isActive}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[rgba(62,78,111,0.2)] accent-[#3E4E6F]"
                    />
                    <label htmlFor="isActive" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Activer la stratégie
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="autoExecute"
                      id="autoExecute"
                      defaultChecked={strategy.autoExecute}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[rgba(62,78,111,0.2)] accent-[#3E4E6F]"
                    />
                    <label htmlFor="autoExecute" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Auto-exécution
                    </label>
                  </div>
                </div>
              </div>
              <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="space-y-6">
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Règles</h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Montant minimum</div>
                  <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {rules.minAmount ? `${rules.minAmount} USD` : "Non défini"}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Montant maximum</div>
                  <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {rules.maxAmount ? `${rules.maxAmount} USD` : "Non défini"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Performance</h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Exécutions</div>
                  <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {metrics.executionCount || 0}
                  </div>
                </div>
                {metrics.lastExecuted && (
                  <div>
                    <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Dernière exécution</div>
                    <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {new Date(metrics.lastExecuted).toLocaleString("fr-FR")}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

