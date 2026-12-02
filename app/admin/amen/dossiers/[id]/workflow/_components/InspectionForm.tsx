"use client"

import { useState } from "react"
import { updateWorkflowStep, addWorkflowDocument } from "@/app/actions/sale-workflow"
import { DocumentType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { Calendar, FileText, CheckCircle2, XCircle, Loader2 } from "lucide-react"
import { getDefaultDocumentTypeForStep, generateDocumentName } from "@/lib/workflow-document-mapper"

interface InspectionFormProps {
  workflowId: string
  saleId: string
  workflow: any
}

export function InspectionForm({ workflowId, saleId, workflow }: InspectionFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const inspectionRequested = workflow.inspectionRequested
  const inspectionCompleted = workflow.completedSteps?.includes(WorkflowStep.INSPECTION_COMPLETED)
  const inspectionResult = workflow.inspectionResult as any

  async function handleRequestInspection(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    try {
      const result = await updateWorkflowStep(workflowId, {
        step: WorkflowStep.INSPECTION_REQUESTED,
        notes: "Inspection demandée par le client",
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        window.location.reload()
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la demande d'inspection")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCompleteInspection(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    const passed = formData.get("passed") === "true"
    const notes = formData.get("notes") as string
    const inspector = formData.get("inspector") as string
    const date = formData.get("date") as string

    try {
      const result = await updateWorkflowStep(workflowId, {
        step: WorkflowStep.INSPECTION_COMPLETED,
        notes: `Inspection ${passed ? "réussie" : "échouée"}`,
        stepData: {
          date: date || new Date().toISOString(),
          result: {
            passed,
            notes,
            inspector,
          },
        },
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        window.location.reload()
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la complétion de l'inspection")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDocumentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setIsSubmitting(true)
    setError(null)

    try {
      const documentType = getDefaultDocumentTypeForStep(WorkflowStep.INSPECTION_COMPLETED)
      const name = generateDocumentName(WorkflowStep.INSPECTION_COMPLETED, file.name)
      
      const result = await addWorkflowDocument(workflowId, {
        step: WorkflowStep.INSPECTION_COMPLETED,
        documentType,
        file,
        name,
        notes: "Document d'inspection",
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'upload du document")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!inspectionRequested && !inspectionCompleted) {
    return (
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Demander une inspection
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Si le client demande une inspection, vous pouvez l&apos;activer ici. Cela ajoutera les étapes
          d&apos;inspection au workflow.
        </p>
        <form onSubmit={handleRequestInspection}>
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400">
              Inspection demandée avec succès
            </div>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                En cours...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" />
                Demander l&apos;inspection
              </>
            )}
          </button>
        </form>
      </div>
    )
  }

  if (inspectionRequested && !inspectionCompleted) {
    return (
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Compléter l&apos;inspection
        </h3>
        <form onSubmit={handleCompleteInspection} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400">
              Inspection complétée avec succès
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Date de l&apos;inspection
            </label>
            <input
              type="date"
              name="date"
              required
              defaultValue={new Date().toISOString().split("T")[0]}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Inspecteur
            </label>
            <input
              type="text"
              name="inspector"
              required
              placeholder="Nom de l'inspecteur"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Résultat
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="passed"
                  value="true"
                  required
                  className="h-4 w-4 text-green-600 focus:ring-green-500"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  Réussi
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="passed"
                  value="false"
                  required
                  className="h-4 w-4 text-red-600 focus:ring-red-500"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <XCircle className="h-4 w-4 text-red-500" />
                  Échoué
                </span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Notes
            </label>
            <textarea
              name="notes"
              rows={4}
              placeholder="Notes sur l'inspection..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Documents d&apos;inspection
            </label>
            <input
              type="file"
              onChange={handleDocumentUpload}
              accept=".pdf,.jpg,.jpeg,.png"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Rapport d&apos;inspection, photos, certificats...
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                En cours...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Compléter l&apos;inspection
              </>
            )}
          </button>
        </form>
      </div>
    )
  }

  // Inspection complétée - afficher les résultats
  return (
    <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
        {inspectionResult?.passed ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <XCircle className="h-5 w-5 text-red-500" />
        )}
        Inspection complétée
      </h3>

      <div className="space-y-3">
        <div>
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Résultat:</span>
          <span
            className={`ml-2 px-2 py-1 rounded text-sm font-semibold ${
              inspectionResult?.passed
                ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
            }`}
          >
            {inspectionResult?.passed ? "Réussi" : "Échoué"}
          </span>
        </div>

        {inspectionResult?.inspector && (
          <div>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Inspecteur:</span>
            <span className="ml-2 text-sm text-slate-900 dark:text-slate-100">
              {inspectionResult.inspector}
            </span>
          </div>
        )}

        {inspectionResult?.notes && (
          <div>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Notes:</span>
            <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">{inspectionResult.notes}</p>
          </div>
        )}

        {workflow.inspectionDate && (
          <div>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date:</span>
            <span className="ml-2 text-sm text-slate-900 dark:text-slate-100">
              {new Date(workflow.inspectionDate).toLocaleDateString("fr-FR")}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}



