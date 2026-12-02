import { createComplianceRecord } from "@/app/actions/compliance"
import { requirePermission } from "@/lib/rbac"
import { ComplianceType } from "@prisma/client"
import { redirect } from "next/navigation"

export default async function NewComplianceRecordPage() {
  await requirePermission("trading:compliance:create")

  async function create(formData: FormData) {
    "use server"
    const recordType = String(formData.get("recordType")) as ComplianceType
    const entityType = String(formData.get("entityType") || "")
    const entityId = String(formData.get("entityId") || "")

    const complianceData = {
      notes: formData.get("notes") ? String(formData.get("notes")) : undefined,
    }

    const res = await createComplianceRecord({
      recordType,
      entityType,
      entityId,
      complianceData,
    })

    if (res.success) {
      redirect(`/admin/trading/compliance/${(res as any).record.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Nouveau dossier de conformité
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Créer un nouveau dossier de conformité Dubai Free Zone
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations du dossier</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Type de conformité <span className="text-red-500">*</span>
                </label>
                <select
                  name="recordType"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value="DUBAI_FREE_ZONE">Dubai Free Zone</option>
                  <option value="VAT">VAT</option>
                  <option value="TAX">Tax</option>
                  <option value="REGULATORY">Réglementaire</option>
                  <option value="KYC_AML">KYC/AML</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Type d&apos;entité <span className="text-red-500">*</span>
                </label>
                <select
                  name="entityType"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value="SALE">Vente</option>
                  <option value="ORDER">Commande</option>
                  <option value="INVOICE">Facture</option>
                </select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  ID de l&apos;entité <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="entityId"
                  required
                  placeholder="ID de la vente, commande ou facture"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Notes</label>
              <textarea
                name="notes"
                rows={4}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
              />
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Créer le dossier
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}


