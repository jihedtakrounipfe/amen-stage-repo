import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { SaleType, BusinessUnit } from "@prisma/client"
import { Plus, Edit, Copy, Trash2, CheckCircle2, XCircle } from "lucide-react"
import { createWorkflowTemplate, deleteWorkflowTemplate, duplicateWorkflowTemplate } from "@/app/actions/workflow-templates"
import { DeleteButton } from "../_components/DeleteButton"

export default async function WorkflowTemplatesPage() {
  await requirePermission("amen:workflows:read")

  const templates = await prisma.workflowTemplate.findMany({
    where: {
      businessUnit: BusinessUnit.AMEN,
    },
    include: {
      steps: {
        orderBy: { order: "asc" },
      },
      _count: {
        select: {
          saleWorkflows: true,
        },
      },
    },
    orderBy: [
      { isDefault: "desc" },
      { createdAt: "desc" },
    ],
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Templates de workflows
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gérez les templates de workflows pour les dossiers
          </p>
        </div>
        <Link
          href="/admin/amen/workflows/templates/new"
          className="px-4 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Nouveau template
        </Link>
      </div>

      <div className="grid gap-4">
        {templates.length === 0 ? (
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-12 text-center">
            <p className="text-slate-500 dark:text-slate-400 mb-4">
              Aucun template de workflow trouvé
            </p>
            <Link
              href="/admin/amen/workflows/templates/new"
              className="inline-block px-4 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg text-sm font-medium transition-colors"
            >
              Créer le premier template
            </Link>
          </div>
        ) : (
          templates.map((template) => (
            <div
              key={template.id}
              className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {template.name}
                    </h3>
                    {template.isDefault && (
                      <span className="px-2 py-1 bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-amen-primary-dark dark:text-amen-primary-light text-xs font-semibold rounded">
                        Par défaut
                      </span>
                    )}
                    {template.isActive ? (
                      <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-semibold rounded flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Actif
                      </span>
                    ) : (
                      <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded flex items-center gap-1">
                        <XCircle className="h-3 w-3" />
                        Inactif
                      </span>
                    )}
                    <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-semibold rounded">
                      {template.saleType === "TRIANGULAIRE" ? "Triangulaire" : "Directe"}
                    </span>
                  </div>
                  {template.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                      {template.description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                    <span>{template.steps.length} étape(s)</span>
                    <span>•</span>
                    <span>{template._count.saleWorkflows} workflow(s) actif(s)</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <Link
                    href={`/admin/amen/workflows/templates/${template.id}`}
                    className="p-2 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                    title="Éditer"
                  >
                    <Edit className="h-4 w-4" />
                  </Link>
                  <form
                    action={async () => {
                      "use server"
                      await duplicateWorkflowTemplate(template.id)
                    }}
                    className="inline"
                  >
                    <button
                      type="submit"
                      className="p-2 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                      title="Dupliquer"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </form>
                  {template._count.saleWorkflows === 0 && (
                    <form
                      action={async () => {
                        "use server"
                        await deleteWorkflowTemplate(template.id)
                      }}
                      className="inline"
                    >
                      <DeleteButton
                        confirmMessage="Êtes-vous sûr de vouloir supprimer ce template ?"
                        className="p-2 border border-red-300 dark:border-red-600 rounded-lg text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </DeleteButton>
                    </form>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

