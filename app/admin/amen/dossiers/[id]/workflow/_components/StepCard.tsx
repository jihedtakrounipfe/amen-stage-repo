"use client"

import { SaleType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { CheckCircle2, Circle, Clock, ArrowRight, FileText, AlertCircle } from "lucide-react"
import Link from "next/link"
import { getRequiredDocuments, getWorkflowForSaleTypeSync } from "@/lib/workflow-engine"
import { useEffect, useState } from "react"

interface StepCardProps {
  step: WorkflowStep
  workflow: any
  saleId: string
  isCompleted: boolean
  isCurrent: boolean
  saleType?: SaleType
}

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

const stepDescriptions: Partial<Record<WorkflowStep, string>> = {
  ORDER_PLACED: "Commande initiale passée",
  PAYMENT_TERMS_SET: "Conditions de paiement définies",
  CLIENT_PAYMENT_RECEIVED: "Paiement client reçu",
  SUPPLIER_PAYMENT_SENT: "Paiement fournisseur envoyé",
  SUPPLIER_INVOICE_RECEIVED: "Facture fournisseur reçue",
  SUPPLIER_DOCUMENTS_RECEIVED: "Documents fournisseur reçus",
  BL_PREPARED_FOR_SUPPLIER: "B/L préparé pour fournisseur",
  INSPECTION_REQUESTED: "Demande d'inspection du client",
  INSPECTION_COMPLETED: "Inspection effectuée et validée",
  BL_PREPARED: "Bill of Lading préparé",
  BL_AMENDED: "Modification du Bill of Lading",
  BL_CHANGED_FOR_CLIENT: "B/L changé pour client",
  DOCUMENTS_RECEIVED: "Réception de tous les documents",
  PAYMENT_RECEIVED: "Paiement reçu",
  INVOICE_ISSUED: "Facture émise au client ou Amen Global",
  INVOICE_ISSUED_TO_CLIENT: "Facture émise au client",
  PORT_ARRIVAL: "Arrivée du produit au port",
  INTERMEDIATE_TRANSIT: "Transit intermédiaire",
  CUSTOMS_CLEARANCE: "Dédouanement effectué",
  HOMOLOGATION: "Homologation validée",
  LOGISTICS_STARTED: "Transfert à Amen Global pour logistique",
  COMPLETED: "Workflow terminé",
}

export function StepCard({ step, workflow, saleId, isCompleted, isCurrent, saleType = "DIRECTE" }: StepCardProps) {
  const stepDocuments = workflow.documents?.filter((doc: any) => doc.step === step) || []
  const stepIssues = workflow.issues?.filter((issue: any) => issue.step === step && issue.status !== "CLOSED") || []
  
  const [requiredDocs, setRequiredDocs] = useState<string[]>([])
  const [stepDef, setStepDef] = useState<any>(null)

  useEffect(() => {
    const workflowDef = getWorkflowForSaleTypeSync(saleType)
    const stepDefinition = workflowDef.steps.find((s) => s.step === step)
    setStepDef(stepDefinition)
    if (stepDefinition?.requiredDocuments) {
      setRequiredDocs(stepDefinition.requiredDocuments)
    }
  }, [step, saleType])

  const uploadedDocTypes = stepDocuments.map((doc: any) => doc.documentType)
  const missingDocs = requiredDocs.filter((reqDoc) => !uploadedDocTypes.includes(reqDoc as any))
  const hasMissingDocs = missingDocs.length > 0 && isCurrent

  return (
    <div
      className={`border rounded-xl p-4 transition-all ${
        isCurrent
          ? "border-[#3E4E6F] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] dark:border-[#5A6A8F]"
          : isCompleted
            ? "border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10"
            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          {isCompleted ? (
            <CheckCircle2 className="h-5 w-5 text-green-500" />
          ) : isCurrent ? (
            <Clock className="h-5 w-5 text-[#3E4E6F]" />
          ) : (
            <Circle className="h-5 w-5 text-slate-400" />
          )}
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {stepLabels[step] || step}
          </h3>
        </div>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
        {stepDef?.description || stepDescriptions[step] || ""}
      </p>

      {/* Documents requis */}
      {requiredDocs.length > 0 && isCurrent && (
        <div className="mb-3 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <FileText className="h-3 w-3 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-semibold text-blue-900 dark:text-blue-200">
              Documents requis:
            </span>
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            {requiredDocs.map((docType) => {
              const isUploaded = uploadedDocTypes.includes(docType as any)
              return (
                <span
                  key={docType}
                  className={`text-xs px-1.5 py-0.5 rounded ${
                    isUploaded
                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                  }`}
                >
                  {docType}
                  {isUploaded && " ✓"}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* Alertes */}
      {hasMissingDocs && (
        <div className="mb-3 p-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-orange-800 dark:text-orange-200">
            <div className="font-semibold mb-1">Documents manquants:</div>
            <div className="space-y-0.5">
              {missingDocs.map((doc) => (
                <div key={doc}>• {doc}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        {stepDocuments.length > 0 && (
          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded">
            {stepDocuments.length} doc{stepDocuments.length > 1 ? "s" : ""}
          </span>
        )}
        {stepIssues.length > 0 && (
          <span className="px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded">
            {stepIssues.length} problème{stepIssues.length > 1 ? "s" : ""}
          </span>
        )}
        {stepDef?.optional && (
          <span className="px-2 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded">
            Optionnel
          </span>
        )}
      </div>

      {isCurrent && (
        <Link
          href={`/admin/trading/ventes/${saleId}/workflow/${step.toLowerCase()}`}
          className={`mt-3 inline-flex items-center gap-1 text-xs font-medium ${
            hasMissingDocs
              ? "text-orange-600 hover:text-orange-700 dark:text-orange-400"
              : "text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
          }`}
        >
          {hasMissingDocs ? "Compléter les documents" : "Compléter cette étape"}{" "}
          <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  )
}


