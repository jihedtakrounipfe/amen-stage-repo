import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { updateWorkflowStep } from "@/app/actions/sale-workflow"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Incoterm } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { DocumentUpload } from "../_components/DocumentUpload"
import { getWorkflowForSaleType } from "@/lib/workflow-engine"
import { CheckCircle2 } from "lucide-react"

const stepLabels: Partial<Record<WorkflowStep, string>> = {
  ORDER_PLACED: "Commande passée",
  PAYMENT_TERMS_SET: "Conditions de paiement définies",
  CLIENT_PAYMENT_RECEIVED: "Paiement client reçu",
  SUPPLIER_PAYMENT_SENT: "Paiement fournisseur envoyé",
  SUPPLIER_INVOICE_RECEIVED: "Facture fournisseur reçue",
  SUPPLIER_DOCUMENTS_RECEIVED: "Documents fournisseur reçus",
  BL_PREPARED_FOR_SUPPLIER: "B/L préparé pour fournisseur",
  INSPECTION_REQUESTED: "Inspection demandée",
  INSPECTION_COMPLETED: "Inspection terminée",
  BL_PREPARED: "Bill of Lading préparé",
  BL_AMENDED: "Bill of Lading modifié",
  BL_CHANGED_FOR_CLIENT: "B/L changé pour client",
  DOCUMENTS_RECEIVED: "Documents reçus",
  PAYMENT_RECEIVED: "Paiement reçu",
  INVOICE_ISSUED: "Facture émise",
  INVOICE_ISSUED_TO_CLIENT: "Facture émise au client",
  PORT_ARRIVAL: "Arrivée au port",
  INTERMEDIATE_TRANSIT: "Transit intermédiaire",
  CUSTOMS_CLEARANCE: "Dédouanement",
  HOMOLOGATION: "Homologation",
  LOGISTICS_STARTED: "Logistique démarrée",
  COMPLETED: "Terminé",
}

function stepToEnum(step: string): WorkflowStep | null {
  // Convertir "order_placed" en "ORDER_PLACED"
  // Le paramètre peut venir avec des tirets ou des underscores
  const normalized = step.replace(/-/g, "_")
  const upperStep = normalized.toUpperCase()
  const validSteps = Object.values(WorkflowStep) as string[]
  if (validSteps.includes(upperStep)) {
    return upperStep as WorkflowStep
  }
  return null
}

export default async function WorkflowStepPage({
  params,
}: {
  params: Promise<{ id: string; step: string }>
}) {
  await requirePermission("trading:ventes:update")
  const { id, step } = await params

  const stepEnum = stepToEnum(step)
  if (!stepEnum) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-red-500">Étape invalide</p>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      workflow: {
        include: {
          documents: {
            orderBy: { createdAt: "desc" },
          },
        },
      },
      client: { select: { id: true, name: true, email: true } },
    },
  })

  // Récupérer les données spécifiques du workflow pour l'étape complétée
  const workflowData: any = {}
  if (sale?.workflow) {
    if (stepEnum === WorkflowStep.INSPECTION_COMPLETED) {
      if (sale.workflow.inspectionDate) workflowData.date = sale.workflow.inspectionDate
      if (sale.workflow.inspectionResult) workflowData.result = sale.workflow.inspectionResult
    }
    if (stepEnum === WorkflowStep.BL_PREPARED) {
      if (sale.workflow.blNumber) workflowData.blNumber = sale.workflow.blNumber
      if (sale.workflow.blDate) workflowData.blDate = sale.workflow.blDate
    }
    if (stepEnum === WorkflowStep.PORT_ARRIVAL && sale.workflow.portArrivalDate) {
      workflowData.date = sale.workflow.portArrivalDate
    }
    if (stepEnum === WorkflowStep.CUSTOMS_CLEARANCE && sale.workflow.customsClearanceDate) {
      workflowData.date = sale.workflow.customsClearanceDate
    }
    if (stepEnum === WorkflowStep.HOMOLOGATION && sale.workflow.homologationDate) {
      workflowData.date = sale.workflow.homologationDate
    }
    if (stepEnum === WorkflowStep.INVOICE_ISSUED && sale.workflow.invoiceRecipient) {
      workflowData.recipient = sale.workflow.invoiceRecipient
    }
  }

  if (!sale || !sale.workflow) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Vente ou workflow introuvable</p>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  // Vérifier que l'étape est accessible (soit c'est l'étape actuelle, soit toutes ses dépendances sont complétées)
  const workflowDef = await getWorkflowForSaleType(sale.saleType, sale.businessUnit)
  const stepDef = workflowDef.steps.find((s) => s.step === stepEnum)
  
  const completedSteps = Array.isArray(sale.workflow.completedSteps)
    ? (sale.workflow.completedSteps as string[])
    : []
  
  const isCurrentStep = sale.workflow.currentStep === stepEnum
  const isCompleted = completedSteps.includes(stepEnum)
  
  // Vérifier si l'étape est accessible
  let isAccessible = isCurrentStep || isCompleted
  
  if (!isAccessible && stepDef?.dependsOn) {
    // L'étape est accessible si toutes ses dépendances sont complétées
    isAccessible = stepDef.dependsOn.every((dep) => completedSteps.includes(dep))
  }
  
  if (!isAccessible) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">
            Cette étape n&apos;est pas accessible
          </p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-2">
            {stepDef?.dependsOn && stepDef.dependsOn.length > 0 ? (
              <>
                Dépendances requises : {stepDef.dependsOn.map(dep => stepLabels[dep]).join(", ")}
                <br />
                Étape actuelle : {stepLabels[sale.workflow.currentStep]}
              </>
            ) : (
              `Étape actuelle : ${stepLabels[sale.workflow.currentStep]}`
            )}
          </p>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  async function completeStep(formData: FormData) {
    "use server"
    const notes = String(formData.get("notes") || "")
    
    // Récupérer les données spécifiques selon l'étape
    const stepData: any = {}
    
    if (stepEnum === WorkflowStep.INSPECTION_COMPLETED) {
      const date = formData.get("inspectionDate")
      const result = formData.get("inspectionResult")
      if (date) stepData.date = date
      if (result) stepData.result = result
    }
    
    if (stepEnum === WorkflowStep.BL_PREPARED) {
      const blNumber = formData.get("blNumber")
      const blDate = formData.get("blDate")
      if (blNumber) stepData.blNumber = String(blNumber)
      if (blDate) stepData.blDate = String(blDate)
    }
    
    if (stepEnum === WorkflowStep.BL_AMENDED) {
      const amendmentReason = formData.get("amendmentReason")
      const amendmentDate = formData.get("amendmentDate")
      if (amendmentReason) stepData.reason = String(amendmentReason)
      if (amendmentDate) stepData.date = String(amendmentDate)
    }
    
    if (stepEnum === WorkflowStep.INVOICE_ISSUED) {
      const recipient = formData.get("recipient")
      if (recipient) stepData.recipient = String(recipient)
    }
    
    if (stepEnum === WorkflowStep.PORT_ARRIVAL) {
      const date = formData.get("portArrivalDate")
      if (date) stepData.date = String(date)
    }
    
    if (stepEnum === WorkflowStep.CUSTOMS_CLEARANCE) {
      const date = formData.get("customsClearanceDate")
      if (date) stepData.date = String(date)
    }
    
    if (stepEnum === WorkflowStep.HOMOLOGATION) {
      const date = formData.get("homologationDate")
      if (date) stepData.date = String(date)
    }

    const result = await updateWorkflowStep(sale.workflow!.id, {
      step: stepEnum,
      notes,
      stepData: Object.keys(stepData).length > 0 ? stepData : undefined,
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
            {stepLabels[stepEnum]} - {sale.saleNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            {isCompleted ? "Visualiser cette étape complétée" : isCurrentStep ? "Compléter cette étape du workflow" : "Accéder à cette étape"}
          </p>
        </div>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour au workflow
        </Link>
      </div>

      {/* Afficher les informations de l'étape complétée */}
      {isCompleted && (
        <div className="border border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            <h2 className="text-lg font-semibold text-green-900 dark:text-green-100">
              Cette étape est complétée
            </h2>
          </div>
          
          {/* Afficher les données de l'étape depuis le timeline ou le workflow */}
          {(() => {
            const timeline = (sale.workflow?.timeline as any) || []
            const stepEntry = Array.isArray(timeline)
              ? timeline.find((entry: any) => entry.step === stepEnum)
              : null
            
            // Utiliser les données du workflow si disponibles, sinon celles du timeline
            const stepData = Object.keys(workflowData).length > 0 ? workflowData : (stepEntry?.data || {})
            
            if (stepEntry || Object.keys(workflowData).length > 0) {
              return (
                <div className="space-y-3">
                  {stepEntry.date && (
                    <div>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Date de complétion : </span>
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {new Date(stepEntry.date).toLocaleDateString("fr-FR", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  )}
                  {stepEntry.notes && (
                    <div>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Notes : </span>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{stepEntry.notes}</p>
                    </div>
                  )}
                  {stepData && Object.keys(stepData).length > 0 && (
                    <div className="space-y-2">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Détails de l&apos;étape : </span>
                      <div className="mt-2 p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
                        {stepEnum === WorkflowStep.INSPECTION_COMPLETED && (
                          <>
                            {stepData.date && (
                              <div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date d&apos;inspection : </span>
                                <span className="text-sm text-slate-700 dark:text-slate-300">
                                  {new Date(stepData.date).toLocaleDateString("fr-FR")}
                                </span>
                              </div>
                            )}
                            {stepData.result && (
                              <div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Résultat : </span>
                                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{stepData.result}</p>
                              </div>
                            )}
                          </>
                        )}
                        {stepEnum === WorkflowStep.BL_PREPARED && (
                          <>
                            {stepData.blNumber && (
                              <div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro de B/L : </span>
                                <span className="text-sm text-slate-700 dark:text-slate-300">{stepData.blNumber}</span>
                              </div>
                            )}
                            {stepData.blDate && (
                              <div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date du B/L : </span>
                                <span className="text-sm text-slate-700 dark:text-slate-300">
                                  {new Date(stepData.blDate).toLocaleDateString("fr-FR")}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        {stepEnum === WorkflowStep.BL_AMENDED && (
                          <>
                            {stepData.reason && (
                              <div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Raison : </span>
                                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{stepData.reason}</p>
                              </div>
                            )}
                            {stepData.date && (
                              <div>
                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date de modification : </span>
                                <span className="text-sm text-slate-700 dark:text-slate-300">
                                  {new Date(stepData.date).toLocaleDateString("fr-FR")}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        {stepEnum === WorkflowStep.INVOICE_ISSUED && stepData.recipient && (
                          <div>
                            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Destinataire : </span>
                            <span className="text-sm text-slate-700 dark:text-slate-300">
                              {stepData.recipient === "CLIENT" ? "Client" : stepData.recipient === "AMEN_GLOBAL" ? "Amen Global Assistance" : stepData.recipient}
                            </span>
                          </div>
                        )}
                        {(stepEnum === WorkflowStep.PORT_ARRIVAL || stepEnum === WorkflowStep.CUSTOMS_CLEARANCE || stepEnum === WorkflowStep.HOMOLOGATION) && stepData.date && (
                          <div>
                            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Date : </span>
                            <span className="text-sm text-slate-700 dark:text-slate-300">
                              {new Date(stepData.date).toLocaleDateString("fr-FR")}
                            </span>
                          </div>
                        )}
                        {/* Pour les autres types d'étapes, afficher les données en format JSON */}
                        {![
                          WorkflowStep.INSPECTION_COMPLETED,
                          WorkflowStep.BL_PREPARED,
                          WorkflowStep.BL_AMENDED,
                          WorkflowStep.INVOICE_ISSUED,
                          WorkflowStep.PORT_ARRIVAL,
                          WorkflowStep.CUSTOMS_CLEARANCE,
                          WorkflowStep.HOMOLOGATION,
                        ].includes(stepEnum) && Object.keys(stepData).length > 0 && (
                          <pre className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                            {JSON.stringify(stepData, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            }
            return null
          })()}
        </div>
      )}

      {!isCompleted && (
        <form action={completeStep} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        {/* Champs spécifiques selon l'étape */}
        {stepEnum === WorkflowStep.INSPECTION_COMPLETED && (
          <>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Date d&apos;inspection
              </label>
              <input
                type="date"
                name="inspectionDate"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                defaultValue={new Date().toISOString().split("T")[0]}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Résultat de l&apos;inspection
              </label>
              <textarea
                name="inspectionResult"
                rows={4}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                placeholder="Décrivez le résultat de l'inspection..."
              />
            </div>
          </>
        )}

        {stepEnum === WorkflowStep.BL_PREPARED && (
          <>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Numéro du Bill of Lading
              </label>
              <input
                type="text"
                name="blNumber"
                required
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                placeholder="BL-XXXX-XXXX"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Date du Bill of Lading
              </label>
              <input
                type="date"
                name="blDate"
                required
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                defaultValue={new Date().toISOString().split("T")[0]}
              />
            </div>
          </>
        )}

        {stepEnum === WorkflowStep.BL_AMENDED && (
          <>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Raison de la modification
              </label>
              <textarea
                name="amendmentReason"
                required
                rows={4}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                placeholder="Expliquez la raison de la modification du B/L..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Date de modification
              </label>
              <input
                type="date"
                name="amendmentDate"
                required
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                defaultValue={new Date().toISOString().split("T")[0]}
              />
            </div>
          </>
        )}

        {stepEnum === WorkflowStep.INVOICE_ISSUED && (
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Destinataire de la facture
            </label>
            <select
              name="recipient"
              required
              className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
            >
              <option value="">Sélectionner...</option>
              <option value="CLIENT">Client ({sale.client.name || sale.client.email})</option>
              <option value="AMEN_GLOBAL">Amen Global Assistance</option>
            </select>
          </div>
        )}

        {(stepEnum === WorkflowStep.PORT_ARRIVAL ||
          stepEnum === WorkflowStep.CUSTOMS_CLEARANCE ||
          stepEnum === WorkflowStep.HOMOLOGATION) && (
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Date
            </label>
            <input
              type="date"
              name={
                stepEnum === WorkflowStep.PORT_ARRIVAL
                  ? "portArrivalDate"
                  : stepEnum === WorkflowStep.CUSTOMS_CLEARANCE
                    ? "customsClearanceDate"
                    : "homologationDate"
              }
              required
              className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              defaultValue={new Date().toISOString().split("T")[0]}
            />
          </div>
        )}

        {/* Notes générales */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Notes (optionnel)
          </label>
          <textarea
            name="notes"
            rows={4}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
            placeholder="Ajoutez des notes sur cette étape..."
          />
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
          >
            Compléter cette étape
          </button>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>
      )}

      {/* Section Documents */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Documents de cette étape
        </h2>
        <DocumentUpload
          workflowId={sale.workflow.id}
          step={stepEnum}
          documents={sale.workflow.documents.map((doc) => ({
            id: doc.id,
            name: doc.name,
            url: doc.url,
            documentType: doc.documentType,
            step: doc.step as WorkflowStep,
            receivedDate: doc.receivedDate?.toISOString(),
            createdAt: doc.createdAt.toISOString(),
          }))}
          saleId={id}
          saleNumber={sale.saleNumber}
        />
      </div>
    </div>
  )
}

