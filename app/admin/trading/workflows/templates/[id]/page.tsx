import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import Link from "next/link"
import { updateWorkflowTemplate, reorderWorkflowSteps } from "@/app/actions/workflow-templates"
import { ArrowUp, ArrowDown, Plus, Edit, Trash2 } from "lucide-react"
import { deleteWorkflowStep } from "@/app/actions/workflow-templates"
import { DeleteButton } from "../../_components/DeleteButton"

export default async function WorkflowTemplateEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:ventes:update")
  const { id } = await params

  const template = await prisma.workflowTemplate.findUnique({
    where: { id },
    include: {
      steps: {
        orderBy: { order: "asc" },
        include: {
          notificationRules: {
            where: { isActive: true },
          },
        },
      },
    },
  })

  if (!template) {
    redirect("/admin/trading/workflows/templates")
  }

  async function updateTemplate(formData: FormData) {
    "use server"
    const name = formData.get("name") as string
    const description = formData.get("description") as string | null
    const isDefault = formData.get("isDefault") === "on"
    const isActive = formData.get("isActive") === "on"

    await updateWorkflowTemplate(id, {
      name,
      description: description || undefined,
      isDefault,
      isActive,
    })

    redirect(`/admin/trading/workflows/templates/${id}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Éditer le template: {template.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Modifiez les paramètres et les étapes du workflow
          </p>
        </div>
        <Link
          href="/admin/trading/workflows/templates"
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour à la liste
        </Link>
      </div>

      <form action={updateTemplate} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Nom du template
          </label>
          <input
            type="text"
            name="name"
            defaultValue={template.name}
            required
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Description
          </label>
          <textarea
            name="description"
            defaultValue={template.description || ""}
            rows={3}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="isDefault"
            id="isDefault"
            defaultChecked={template.isDefault}
            className="h-4 w-4 rounded border-slate-300 accent-[#3E4E6F] focus:ring-[#3E4E6F]"
          />
          <label htmlFor="isDefault" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Template par défaut pour {template.saleType}
          </label>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="isActive"
            id="isActive"
            defaultChecked={template.isActive}
            className="h-4 w-4 rounded border-slate-300 accent-[#3E4E6F] focus:ring-[#3E4E6F]"
          />
          <label htmlFor="isActive" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Template actif
          </label>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
          >
            Enregistrer
          </button>
          <Link
            href="/admin/trading/workflows/templates"
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>

      {/* Liste des étapes */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Étapes du workflow ({template.steps.length})
          </h2>
          <Link
            href={`/admin/trading/workflows/templates/${id}/steps/new`}
            className="px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Ajouter une étape
          </Link>
        </div>

        <div className="space-y-2">
          {template.steps.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
              Aucune étape définie. Ajoutez votre première étape.
            </p>
          ) : (
            template.steps.map((step, index) => (
              <div
                key={step.id}
                className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
              >
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] flex items-center justify-center text-xs font-semibold text-[#2E3A5F] dark:text-[#5A6A8F]">
                  {step.order}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {step.label}
                    </h3>
                    {step.required && (
                      <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs rounded">
                        Requis
                      </span>
                    )}
                    {step.optional && (
                      <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 text-xs rounded">
                        Optionnel
                      </span>
                    )}
                    {step.notificationRules.length > 0 && (
                      <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs rounded">
                        {step.notificationRules.length} notification(s)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {step.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-500 mt-1">
                    Clé: <code className="bg-slate-200 dark:bg-slate-600 px-1 rounded">{step.stepKey}</code>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {index > 0 && (
                    <form
                      action={async () => {
                        "use server"
                        const newOrder = [...template.steps.map((s) => s.id)]
                        const temp = newOrder[index]
                        newOrder[index] = newOrder[index - 1]
                        newOrder[index - 1] = temp
                        await reorderWorkflowSteps(id, newOrder)
                      }}
                      className="inline"
                    >
                      <button
                        type="submit"
                        className="p-2 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        title="Déplacer vers le haut"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                  {index < template.steps.length - 1 && (
                    <form
                      action={async () => {
                        "use server"
                        const newOrder = [...template.steps.map((s) => s.id)]
                        const temp = newOrder[index]
                        newOrder[index] = newOrder[index + 1]
                        newOrder[index + 1] = temp
                        await reorderWorkflowSteps(id, newOrder)
                      }}
                      className="inline"
                    >
                      <button
                        type="submit"
                        className="p-2 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        title="Déplacer vers le bas"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                  <Link
                    href={`/admin/trading/workflows/templates/${id}/steps/${step.id}`}
                    className="p-2 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                    title="Éditer"
                  >
                    <Edit className="h-4 w-4" />
                  </Link>
                  <form
                    action={async () => {
                      "use server"
                      await deleteWorkflowStep(step.id)
                    }}
                    className="inline"
                  >
                    <DeleteButton
                      confirmMessage="Êtes-vous sûr de vouloir supprimer cette étape ?"
                      className="p-2 border border-red-300 dark:border-red-600 rounded-lg text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      title="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" />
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

