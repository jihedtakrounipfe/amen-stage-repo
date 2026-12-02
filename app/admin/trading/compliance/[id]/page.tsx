import { updateComplianceStatus } from "@/app/actions/compliance"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { ComplianceType, ComplianceStatus } from "@prisma/client"
import { redirect } from "next/navigation"
import Link from "next/link"
import { getSessionUser } from "@/lib/rbac"

export default async function ComplianceRecordDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:compliance:read")

  const { id } = await params
  const record = await prisma.complianceRecord.findUnique({
    where: { id },
  })

  if (!record) {
    redirect("/admin/trading/compliance")
  }

  const complianceData = (record.complianceData as any) || {}
  const documents = (record.documents as any) || {}

  async function update(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    const status = String(formData.get("status")) as ComplianceStatus
    const notes = formData.get("notes") ? String(formData.get("notes")) : undefined

    await updateComplianceStatus(id, {
      status,
      notes,
      reviewedBy: user.email || user.name || undefined,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Dossier de conformité
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            {record.recordType} - {record.entityType} #{record.entityId.slice(0, 8)}
          </p>
        </div>
        <Link
          href="/admin/trading/compliance"
          className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
        >
          Retour
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations</h2>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Type</div>
              <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{record.recordType}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Entité</div>
              <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {record.entityType} #{record.entityId}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut actuel</div>
              <div className="mt-1">
                <span
                  className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                    record.status === ComplianceStatus.COMPLIANT
                      ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                      : record.status === ComplianceStatus.NON_COMPLIANT
                      ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                      : record.status === ComplianceStatus.UNDER_REVIEW
                      ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                      : "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
                  }`}
                >
                  {record.status}
                </span>
              </div>
            </div>
            {record.reviewedBy && (
              <div>
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Révisé par</div>
                <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{record.reviewedBy}</div>
                {record.reviewedAt && (
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {new Date(record.reviewedAt).toLocaleString("fr-FR")}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Mettre à jour le statut</h2>
          </div>
          <div className="p-6">
            <form action={update} className="space-y-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Nouveau statut <span className="text-red-500">*</span>
                </label>
                <select
                  name="status"
                  defaultValue={record.status}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value={ComplianceStatus.PENDING}>En attente</option>
                  <option value={ComplianceStatus.COMPLIANT}>Conforme</option>
                  <option value={ComplianceStatus.NON_COMPLIANT}>Non conforme</option>
                  <option value={ComplianceStatus.UNDER_REVIEW}>En révision</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Notes</label>
                <textarea
                  name="notes"
                  rows={4}
                  defaultValue={record.notes || ""}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                />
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
      </div>

      {record.notes && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Notes</h2>
          </div>
          <div className="p-6">
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{record.notes}</p>
          </div>
        </div>
      )}
    </div>
  )
}


