import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import Link from "next/link"
import { updateWorkflowStep } from "@/app/actions/workflow-templates"
import { DocumentType } from "@prisma/client"
import { Plus } from "lucide-react"
import { createNotificationRule, deleteNotificationRule } from "@/app/actions/workflow-notifications"
import { NotificationTrigger, NotificationRecipientType } from "@prisma/client"
import { NotificationChannel } from "@/lib/prisma-enums"
import { DeleteButton } from "../../../../_components/DeleteButton"

export default async function EditWorkflowStepPage({
  params,
}: {
  params: Promise<{ id: string; stepId: string }>
}) {
  await requirePermission("trading:ventes:update")
  const { id, stepId } = await params

  const template = await prisma.workflowTemplate.findUnique({
    where: { id },
    include: {
      steps: {
        orderBy: { order: "asc" },
      },
    },
  })

  const step = await prisma.workflowTemplateStep.findUnique({
    where: { id: stepId },
    include: {
      notificationRules: {
        include: {
          recipients: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  })

  if (!template || !step) {
    redirect("/admin/trading/workflows/templates")
  }

  async function updateStep(formData: FormData) {
    "use server"
    const stepKey = formData.get("stepKey") as string
    const label = formData.get("label") as string
    const description = formData.get("description") as string
    const order = parseInt(formData.get("order") as string)
    const required = formData.get("required") === "on"
    const optional = formData.get("optional") === "on"

    const dependsOnStr = formData.get("dependsOn") as string
    const dependsOn = dependsOnStr ? dependsOnStr.split(",").filter(Boolean) : []

    const requiredDocumentsStr = formData.get("requiredDocuments") as string
    const requiredDocuments = requiredDocumentsStr
      ? requiredDocumentsStr.split(",").filter(Boolean)
      : []

    await updateWorkflowStep(stepId, {
      stepKey,
      label,
      description,
      order,
      required,
      optional,
      dependsOn,
      requiredDocuments,
    })

    redirect(`/admin/trading/workflows/templates/${id}`)
  }

  const documentTypes = Object.values(DocumentType)
  const dependsOnArray = Array.isArray(step.dependsOn) ? step.dependsOn : []
  const requiredDocumentsArray = Array.isArray(step.requiredDocuments)
    ? step.requiredDocuments
    : []

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Éditer l&apos;étape: {step.label}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Modifiez les paramètres de l&apos;étape
          </p>
        </div>
        <Link
          href={`/admin/trading/workflows/templates/${id}`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour au template
        </Link>
      </div>

      <form action={updateStep} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Clé de l&apos;étape <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="stepKey"
            required
            defaultValue={step.stepKey}
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Label <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="label"
            required
            defaultValue={step.label}
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            name="description"
            required
            rows={3}
            defaultValue={step.description}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Ordre <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            name="order"
            required
            defaultValue={step.order}
            min={1}
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="required"
            id="required"
            defaultChecked={step.required}
            className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
          />
          <label htmlFor="required" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Étape obligatoire
          </label>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="optional"
            id="optional"
            defaultChecked={step.optional}
            className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
          />
          <label htmlFor="optional" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Étape optionnelle
          </label>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Dépendances
          </label>
          <select
            name="dependsOn"
            multiple
            className="h-32 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          >
            {template.steps
              .filter((s) => s.id !== step.id)
              .map((s) => (
                <option key={s.id} value={s.stepKey} selected={dependsOnArray.includes(s.stepKey)}>
                  {s.order}. {s.label} ({s.stepKey})
                </option>
              ))}
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Maintenez Ctrl/Cmd pour sélectionner plusieurs étapes
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Documents requis
          </label>
          <select
            name="requiredDocuments"
            multiple
            className="h-32 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          >
            {documentTypes.map((docType) => (
              <option
                key={docType}
                value={docType}
                selected={requiredDocumentsArray.includes(docType)}
              >
                {docType}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Maintenez Ctrl/Cmd pour sélectionner plusieurs documents
          </p>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
          >
            Enregistrer
          </button>
          <Link
            href={`/admin/trading/workflows/templates/${id}`}
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>

      {/* Section Notifications */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Règles de notification ({step.notificationRules.length})
          </h2>
          <Link
            href={`/admin/trading/workflows/templates/${id}/steps/${stepId}/notifications/new`}
            className="px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Ajouter une règle
          </Link>
        </div>

        <div className="space-y-2">
          {step.notificationRules.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
              Aucune règle de notification définie
            </p>
          ) : (
            step.notificationRules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {rule.trigger}
                    </h3>
                    <span className="px-2 py-0.5 bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] text-xs rounded">
                      {(rule.channels as string[]).join(", ")}
                    </span>
                    {rule.recipients.length > 0 && (
                      <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs rounded">
                        {rule.recipients.length} destinataire(s)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {(rule.template as any)?.subject || "Sans sujet"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/admin/trading/workflows/templates/${id}/steps/${stepId}/notifications/${rule.id}`}
                    className="px-3 py-1 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    Éditer
                  </Link>
                  <form
                    action={async () => {
                      "use server"
                      await deleteNotificationRule(rule.id)
                    }}
                    className="inline"
                  >
                    <DeleteButton
                      confirmMessage="Êtes-vous sûr de vouloir supprimer cette règle ?"
                      className="px-3 py-1 border border-red-300 dark:border-red-600 rounded-lg text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      Supprimer
                    </DeleteButton>
                  </form>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

