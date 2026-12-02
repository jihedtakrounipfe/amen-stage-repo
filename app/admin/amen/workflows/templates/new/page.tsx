import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import Link from "next/link"
import { createWorkflowTemplate } from "@/app/actions/workflow-templates"
import { SaleType, BusinessUnit } from "@prisma/client"

export default async function NewWorkflowTemplatePage() {
  await requirePermission("amen:workflows:update")

  async function createTemplate(formData: FormData) {
    "use server"
    const name = formData.get("name") as string
    const description = formData.get("description") as string | null
    const saleType = formData.get("saleType") as SaleType
    const isDefault = formData.get("isDefault") === "on"
    const isActive = formData.get("isActive") === "on"

    const result = await createWorkflowTemplate({
      name,
      description: description || undefined,
      saleType,
      businessUnit: BusinessUnit.AMEN,
      isDefault,
      isActive,
    })

    if (result.success && result.template) {
      redirect(`/admin/amen/workflows/templates/${result.template.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Nouveau template de workflow
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Créez un nouveau template de workflow personnalisé
          </p>
        </div>
        <Link
          href="/admin/amen/workflows/templates"
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Annuler
        </Link>
      </div>

      <form action={createTemplate} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Nom du template <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="name"
            required
            placeholder="Workflow personnalisé"
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Description
          </label>
          <textarea
            name="description"
            rows={3}
            placeholder="Description du workflow"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Type de workflow <span className="text-red-500">*</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block font-normal mt-1">
              Pour les dossiers AMEN, utilisez &quot;Directe&quot; pour les workflows standards
            </span>
          </label>
          <select
            name="saleType"
            required
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          >
            <option value={SaleType.DIRECTE}>Workflow Direct (Standard)</option>
            <option value={SaleType.TRIANGULAIRE}>Workflow Triangulaire</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="isDefault"
            id="isDefault"
            className="h-4 w-4 rounded border-slate-300 accent-amen-primary focus:ring-amen-primary"
          />
          <label htmlFor="isDefault" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Définir comme template par défaut
          </label>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="isActive"
            id="isActive"
            defaultChecked
            className="h-4 w-4 rounded border-slate-300 accent-amen-primary focus:ring-amen-primary"
          />
          <label htmlFor="isActive" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Template actif
          </label>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg font-medium transition-colors"
          >
            Créer le template
          </button>
          <Link
            href="/admin/amen/workflows/templates"
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>
    </div>
  )
}


