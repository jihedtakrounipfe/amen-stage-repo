import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { createWorkflowIssue } from "@/app/actions/sale-workflow"
import { redirect } from "next/navigation"
import Link from "next/link"
import { IssueType, IssueSeverity } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

export default async function NewIssuePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:ventes:update")
  const { id } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: { workflow: true },
  })

  if (!sale || !sale.workflow) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Vente ou workflow introuvable</p>
          <Link href={`/admin/trading/ventes/${id}/workflow`} className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block">
            Retour
          </Link>
        </div>
      </div>
    )
  }

  async function create(formData: FormData) {
    "use server"
    const type = formData.get("type") as IssueType
    const severity = formData.get("severity") as IssueSeverity
    const title = String(formData.get("title") || "")
    const description = String(formData.get("description") || "")
    const step = formData.get("step") as WorkflowStep

    if (!type || !severity || !title || !description || !step) {
      return
    }

    const result = await createWorkflowIssue(sale.workflow!.id, {
      type,
      severity,
      title,
      description,
      step,
    })

    if (result.success) {
      redirect(`/admin/trading/ventes/${id}/workflow`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Nouveau problème
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Signaler un problème dans le workflow
          </p>
        </div>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations du problème</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Type <span className="text-red-500">*</span>
                </label>
                <select
                  name="type"
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value="">Sélectionner un type</option>
                  <option value="DELAY">Retard</option>
                  <option value="MISSING_DOCUMENT">Document manquant</option>
                  <option value="INCORRECT_DOCUMENT">Document incorrect</option>
                  <option value="QUALITY_ISSUE">Problème de qualité</option>
                  <option value="CUSTOMS_BLOCK">Blocage douanier</option>
                  <option value="TRANSPORT_ISSUE">Problème de transport</option>
                  <option value="OTHER">Autre</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Sévérité <span className="text-red-500">*</span>
                </label>
                <select
                  name="severity"
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value="">Sélectionner une sévérité</option>
                  <option value="LOW">Faible</option>
                  <option value="MEDIUM">Moyen</option>
                  <option value="HIGH">Élevé</option>
                  <option value="CRITICAL">Critique</option>
                </select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Étape concernée <span className="text-red-500">*</span>
                </label>
                <select
                  name="step"
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  defaultValue={sale.workflow.currentStep}
                >
                  <option value="ORDER_PLACED">Commande passée</option>
                  <option value="INSPECTION_REQUESTED">Inspection demandée</option>
                  <option value="INSPECTION_COMPLETED">Inspection terminée</option>
                  <option value="BL_PREPARED">Bill of Lading préparé</option>
                  <option value="BL_AMENDED">Bill of Lading modifié</option>
                  <option value="DOCUMENTS_RECEIVED">Documents reçus</option>
                  <option value="INVOICE_ISSUED">Facture émise</option>
                  <option value="PORT_ARRIVAL">Arrivée au port</option>
                  <option value="CUSTOMS_CLEARANCE">Dédouanement</option>
                  <option value="HOMOLOGATION">Homologation</option>
                  <option value="LOGISTICS_STARTED">Logistique démarrée</option>
                  <option value="COMPLETED">Terminé</option>
                </select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Titre <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="Résumé du problème"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="description"
                  required
                  rows={5}
                  placeholder="Décrivez le problème en détail..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                />
              </div>
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Créer le problème
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}


