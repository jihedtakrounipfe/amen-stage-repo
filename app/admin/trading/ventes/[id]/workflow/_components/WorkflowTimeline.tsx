"use client"

import { useState } from "react"
import { WorkflowStep } from "@/lib/prisma-enums"
import { CheckCircle2, Circle, Clock, Filter, Download, ZoomIn, ZoomOut } from "lucide-react"

interface TimelineEntry {
  step: string
  date: string
  user: string
  notes?: string
}

interface WorkflowTimelineProps {
  workflow: any
  sale: any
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

export function WorkflowTimeline({ workflow, sale }: WorkflowTimelineProps) {
  const [filter, setFilter] = useState<"all" | "completed" | "current" | "pending">("all")
  const [zoom, setZoom] = useState(1)

  const timeline: TimelineEntry[] = Array.isArray(workflow.timeline)
    ? (workflow.timeline as TimelineEntry[])
    : []

  const completedSteps = Array.isArray(workflow.completedSteps)
    ? (workflow.completedSteps as string[])
    : []

  const filteredTimeline = timeline.filter((entry) => {
    if (filter === "all") return true
    if (filter === "completed") return completedSteps.includes(entry.step)
    if (filter === "current") return workflow.currentStep === entry.step
    if (filter === "pending") return !completedSteps.includes(entry.step) && workflow.currentStep !== entry.step
    return true
  })

  const exportToCSV = () => {
    const headers = ["Étape", "Date", "Notes"]
    const rows = filteredTimeline.map((entry) => [
      stepLabels[entry.step as WorkflowStep] || entry.step,
      new Date(entry.date).toLocaleString("fr-FR"),
      entry.notes || "",
    ])

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `workflow-${sale.saleNumber}-timeline.csv`
    link.click()
  }

  const exportToJSON = () => {
    const data = {
      saleNumber: sale.saleNumber,
      timeline: filteredTimeline.map((entry) => ({
        step: stepLabels[entry.step as WorkflowStep] || entry.step,
        date: entry.date,
        notes: entry.notes,
      })),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `workflow-${sale.saleNumber}-timeline.json`
    link.click()
  }

  return (
    <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Timeline</h2>
        <div className="flex items-center gap-2">
          {/* Zoom */}
          <div className="flex items-center gap-1 border border-slate-300 dark:border-slate-600 rounded-lg">
            <button
              onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700"
              title="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs text-slate-600 dark:text-slate-400">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(Math.min(2, zoom + 0.1))}
              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700"
              title="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          {/* Filtres */}
          <div className="flex items-center gap-1 border border-slate-300 dark:border-slate-600 rounded-lg">
            <Filter className="h-4 w-4 text-slate-500 ml-2" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="px-2 py-1 text-sm bg-transparent border-0 focus:ring-0 text-slate-900 dark:text-slate-100"
            >
              <option value="all">Tous</option>
              <option value="completed">Complétés</option>
              <option value="current">En cours</option>
              <option value="pending">En attente</option>
            </select>
          </div>

          {/* Export */}
          <div className="flex items-center gap-1 border border-slate-300 dark:border-slate-600 rounded-lg">
            <Download className="h-4 w-4 text-slate-500 ml-2" />
            <button
              onClick={exportToCSV}
              className="px-2 py-1 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              title="Exporter en CSV"
            >
              CSV
            </button>
            <button
              onClick={exportToJSON}
              className="px-2 py-1 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border-l border-slate-300 dark:border-slate-600"
              title="Exporter en JSON"
            >
              JSON
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4" style={{ transform: `scale(${zoom})`, transformOrigin: "top left" }}>
        {filteredTimeline.length > 0 ? (
          filteredTimeline.map((entry, index) => {
            const isCompleted = completedSteps.includes(entry.step)
            const isCurrent = workflow.currentStep === entry.step && !isCompleted

            return (
              <div key={index} className="flex gap-4">
                <div className="flex-shrink-0">
                  {isCompleted ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : isCurrent ? (
                    <Clock className="h-5 w-5 text-[#3E4E6F] animate-pulse" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {stepLabels[entry.step as WorkflowStep] || entry.step.toString()}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {new Date(entry.date).toLocaleString("fr-FR")}
                  </div>
                  {entry.notes && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{entry.notes}</div>
                  )}
                </div>
              </div>
            )
          })
        ) : (
          <div className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
            Aucun événement dans la timeline
          </div>
        )}
      </div>
    </div>
  )
}


