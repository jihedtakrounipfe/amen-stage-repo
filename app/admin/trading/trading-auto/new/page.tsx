import { createTradingStrategy } from "@/app/actions/trading-auto"
import { requirePermission } from "@/lib/rbac"
import { TradingStrategyType } from "@prisma/client"
import { redirect } from "next/navigation"

export default async function NewTradingStrategyPage() {
  await requirePermission("trading:trading_auto:create")

  async function create(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "")
    const type = String(formData.get("type")) as TradingStrategyType
    const isActive = formData.get("isActive") === "on"
    const autoExecute = formData.get("autoExecute") === "on"

    // Règles basiques - à étendre selon les besoins
    const rules = {
      minAmount: formData.get("minAmount") ? parseFloat(String(formData.get("minAmount"))) : undefined,
      maxAmount: formData.get("maxAmount") ? parseFloat(String(formData.get("maxAmount"))) : undefined,
      conditions: formData.get("conditions") ? String(formData.get("conditions")) : undefined,
    }

    const res = await createTradingStrategy({
      name,
      type,
      rules,
      isActive,
      autoExecute,
    })

    if (res.success) {
      redirect(`/admin/trading/trading-auto/${(res as any).strategy.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Nouvelle stratégie de trading
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Créer une nouvelle stratégie de trading automatisé
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations de la stratégie</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Nom <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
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
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value="NORMAL">Normal</option>
                  <option value="TRIANGULAR">Triangulaire</option>
                  <option value="MIXED">Mixte</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Montant minimum
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="minAmount"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Montant maximum
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="maxAmount"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Conditions (JSON)
              </label>
              <textarea
                name="conditions"
                rows={4}
                placeholder='{"key": "value"}'
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y font-mono"
              />
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="isActive"
                  id="isActive"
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
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[rgba(62,78,111,0.2)] accent-[#3E4E6F]"
                />
                <label htmlFor="autoExecute" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Auto-exécution
                </label>
              </div>
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Créer la stratégie
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}


