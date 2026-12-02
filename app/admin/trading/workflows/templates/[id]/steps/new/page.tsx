import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import Link from "next/link"
import { createWorkflowStep } from "@/app/actions/workflow-templates"
import { DocumentType } from "@prisma/client"

export default async function NewWorkflowStepPage({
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
      },
    },
  })

  if (!template) {
    redirect("/admin/trading/workflows/templates")
  }

  const nextOrder = template.steps.length + 1

  async function createStep(formData: FormData) {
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

    await createWorkflowStep(id, {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Nouvelle étape
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Ajoutez une nouvelle étape au workflow &quot;{template.name}&quot;
          </p>
        </div>
        <Link
          href={`/admin/trading/workflows/templates/${id}`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Annuler
        </Link>
      </div>

      <form action={createStep} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Clé de l&apos;étape <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="stepKey"
            required
            placeholder="ORDER_PLACED"
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Identifiant unique de l&apos;étape (ex: ORDER_PLACED, CUSTOM_INSPECTION)
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Label <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="label"
            required
            placeholder="Commande passée"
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
            placeholder="Description de l'étape"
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
            defaultValue={nextOrder}
            min={1}
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="required"
            id="required"
            defaultChecked
            className="h-4 w-4 rounded border-slate-300 accent-[#3E4E6F] focus:ring-[#3E4E6F]"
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
            className="h-4 w-4 rounded border-slate-300 accent-[#3E4E6F] focus:ring-[#3E4E6F]"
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
            {template.steps.map((step) => (
              <option key={step.id} value={step.stepKey}>
                {step.order}. {step.label} ({step.stepKey})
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
              <option key={docType} value={docType}>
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
            Créer l&apos;étape
          </button>
          <Link
            href={`/admin/trading/workflows/templates/${id}`}
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>
    </div>
  )
}


