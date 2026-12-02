"use client"

import { useState } from "react"
import { updateWorkflowStep, addWorkflowDocument } from "@/app/actions/sale-workflow"
import { DocumentType, SaleType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { getDefaultDocumentTypeForStep, generateDocumentName } from "@/lib/workflow-document-mapper"
import { FileText, Edit, History, Upload, Loader2, CheckCircle2 } from "lucide-react"

interface BLManagerProps {
  workflowId: string
  saleId: string
  workflow: any
  saleType: SaleType
}

export function BLManager({ workflowId, saleId, workflow, saleType }: BLManagerProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  const isTriangular = saleType === SaleType.TRIANGULAIRE
  const supplierBL = workflow.supplierBlNumber
  const clientBL = workflow.clientBlNumber
  const mainBL = workflow.blNumber

  async function handleCreateBL(e: React.FormEvent<HTMLFormElement>, type: "main" | "supplier" | "client") {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    const blNumber = formData.get("blNumber") as string
    const blDate = formData.get("blDate") as string
    const notes = formData.get("notes") as string

    try {
      let step: WorkflowStep
      let stepData: any

      if (type === "supplier") {
        step = WorkflowStep.BL_PREPARED_FOR_SUPPLIER
        stepData = {
          blNumber,
          blDate: blDate || new Date().toISOString(),
        }
      } else if (type === "client") {
        const { createClientBL } = await import("@/app/actions/sale-workflow")
        const result = await createClientBL(workflowId, {
          blNumber,
          blDate: new Date(blDate || new Date()),
          notes,
        })
        if (result.error) {
          setError(result.error)
        } else {
          setSuccess(true)
          setTimeout(() => window.location.reload(), 1000)
        }
        setIsSubmitting(false)
        return
      } else {
        step = WorkflowStep.BL_PREPARED
        stepData = {
          blNumber,
          blDate: blDate || new Date().toISOString(),
        }
      }

      const result = await updateWorkflowStep(workflowId, {
        step,
        notes: notes || `B/L ${type === "supplier" ? "fournisseur" : ""} créé`,
        stepData,
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la création du B/L")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleAmendBL(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    const reason = formData.get("reason") as string
    const newBlNumber = formData.get("newBlNumber") as string
    const notes = formData.get("notes") as string

    try {
      const amendments = Array.isArray(workflow.blAmendments) ? workflow.blAmendments : []
      const amendment = {
        reason,
        newBlNumber,
        notes,
        date: new Date().toISOString(),
        previousBlNumber: workflow.blNumber,
      }

      const result = await updateWorkflowStep(workflowId, {
        step: WorkflowStep.BL_AMENDED,
        notes: `B/L modifié: ${reason}`,
        stepData: {
          ...amendment,
          amendments: [...amendments, amendment],
        },
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la modification du B/L")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDocumentUpload(e: React.ChangeEvent<HTMLInputElement>, step: WorkflowStep) {
    const file = e.target.files?.[0]
    if (!file) return

    setIsSubmitting(true)
    setError(null)

    try {
      const documentType = getDefaultDocumentTypeForStep(step)
      const name = generateDocumentName(step, file.name)
      
      const result = await addWorkflowDocument(workflowId, {
        step,
        documentType,
        file,
        name,
        notes: "Bill of Lading",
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

  const blDocuments = workflow.documents?.filter(
    (doc: any) => doc.documentType === DocumentType.BL
  ) || []

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400">
          Opération réussie
        </div>
      )}

      {/* B/L Fournisseur (Triangulaire) */}
      {isTriangular && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Bill of Lading - Fournisseur
          </h3>

          {supplierBL ? (
            <div className="space-y-3">
              <div>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro:</span>
                <span className="ml-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {supplierBL}
                </span>
              </div>
              {workflow.supplierBlDate && (
                <div>
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date:</span>
                  <span className="ml-2 text-sm text-slate-900 dark:text-slate-100">
                    {new Date(workflow.supplierBlDate).toLocaleDateString("fr-FR")}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => handleCreateBL(e, "supplier")} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Numéro de B/L
                </label>
                <input
                  type="text"
                  name="blNumber"
                  required
                  placeholder="BL-2024-001"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Date
                </label>
                <input
                  type="date"
                  name="blDate"
                  required
                  defaultValue={new Date().toISOString().split("T")[0]}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                />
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
                    <FileText className="h-4 w-4" />
                    Créer le B/L fournisseur
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      )}

      {/* B/L Principal / Client */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Bill of Lading {isTriangular ? "- Client" : ""}
        </h3>

        {isTriangular && clientBL ? (
          <div className="space-y-3">
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro:</span>
              <span className="ml-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {clientBL}
              </span>
            </div>
            {workflow.clientBlDate && (
              <div>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date:</span>
                <span className="ml-2 text-sm text-slate-900 dark:text-slate-100">
                  {new Date(workflow.clientBlDate).toLocaleDateString("fr-FR")}
                </span>
              </div>
            )}
          </div>
        ) : !isTriangular && mainBL ? (
          <div className="space-y-3">
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro:</span>
              <span className="ml-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {mainBL}
              </span>
            </div>
            {workflow.blDate && (
              <div>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date:</span>
                <span className="ml-2 text-sm text-slate-900 dark:text-slate-100">
                  {new Date(workflow.blDate).toLocaleDateString("fr-FR")}
                </span>
              </div>
            )}

            {/* Modification du B/L */}
            {!workflow.blAmended && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] flex items-center gap-2">
                  <Edit className="h-4 w-4" />
                  Modifier le B/L
                </summary>
                <form onSubmit={handleAmendBL} className="mt-4 space-y-4 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Raison de la modification
                    </label>
                    <input
                      type="text"
                      name="reason"
                      required
                      placeholder="Erreur dans le nom du destinataire..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Nouveau numéro de B/L
                    </label>
                    <input
                      type="text"
                      name="newBlNumber"
                      required
                      placeholder="BL-2024-001-AMENDED"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Notes
                    </label>
                    <textarea
                      name="notes"
                      rows={3}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        En cours...
                      </>
                    ) : (
                      <>
                        <Edit className="h-4 w-4" />
                        Modifier
                      </>
                    )}
                  </button>
                </form>
              </details>
            )}

            {/* Historique des modifications */}
            {workflow.blAmended && Array.isArray(workflow.blAmendments) && workflow.blAmendments.length > 0 && (
              <div className="mt-4">
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <History className="h-4 w-4" />
                  Historique des modifications ({workflow.blAmendments.length})
                </button>
                {showHistory && (
                  <div className="mt-2 space-y-2 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                    {workflow.blAmendments.map((amendment: any, index: number) => (
                      <div key={index} className="text-sm">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {amendment.newBlNumber}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {amendment.reason} • {new Date(amendment.date).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={(e) => handleCreateBL(e, isTriangular ? "client" : "main")}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Numéro de B/L
              </label>
              <input
                type="text"
                name="blNumber"
                required
                placeholder="BL-2024-001"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Date
              </label>
              <input
                type="date"
                name="blDate"
                required
                defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Notes (optionnel)
              </label>
              <textarea
                name="notes"
                rows={2}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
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
                  <FileText className="h-4 w-4" />
                  Créer le B/L
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Upload de documents B/L */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
          <Upload className="h-4 w-4" />
          Documents B/L
        </h3>

        {blDocuments.length > 0 && (
          <div className="space-y-2 mb-4">
            {blDocuments.map((doc: any) => (
              <div
                key={doc.id}
                className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-700 rounded"
              >
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-slate-500" />
                  <span className="text-sm text-slate-900 dark:text-slate-100">{doc.name}</span>
                </div>
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F]"
                >
                  Voir
                </a>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Uploader un document B/L
          </label>
          <input
            type="file"
            onChange={(e) =>
              handleDocumentUpload(
                e,
                isTriangular && clientBL
                  ? WorkflowStep.BL_CHANGED_FOR_CLIENT
                  : isTriangular
                    ? WorkflowStep.BL_PREPARED_FOR_SUPPLIER
                    : WorkflowStep.BL_PREPARED
              )
            }
            accept=".pdf,.jpg,.jpeg,.png"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
          />
        </div>
      </div>
    </div>
  )
}



