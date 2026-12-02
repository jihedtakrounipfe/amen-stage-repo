"use client"

import { SaleType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { getWorkflowForSaleTypeSync } from "@/lib/workflow-engine"
import { CheckCircle2, Clock, Circle, AlertCircle } from "lucide-react"
import Link from "next/link"

interface WorkflowKanbanProps {
  workflow: any
  saleType: SaleType
  saleId: string
}

export function WorkflowKanban({ workflow, saleType, saleId }: WorkflowKanbanProps) {
  const workflowDef = getWorkflowForSaleTypeSync(saleType)
  const completedSteps = Array.isArray(workflow.completedSteps)
    ? (workflow.completedSteps as string[])
    : []
  const currentStep = workflow.currentStep

  const categorizeSteps = () => {
    const todo: any[] = []

    workflowDef.steps.forEach((stepDef: any) => {
      const step = stepDef.step
      // Inclure toutes les étapes non complétées dans "À faire"
      if (!completedSteps.includes(step)) {
        // Vérifier si l'étape est accessible
        // Une étape est accessible seulement si TOUTES ses dépendances sont complétées
        const canAccess = stepDef.dependsOn
          ? stepDef.dependsOn.every((dep: WorkflowStep) => completedSteps.includes(dep))
          : true

        if (canAccess) {
          todo.push(stepDef)
        } else {
          // Étapes bloquées vont aussi dans "À faire" mais avec indicateur
          todo.push({ ...stepDef, blocked: true })
        }
      }
    })

    return { todo }
  }

  const { todo } = categorizeSteps()

  const StepCard = ({ stepDef, isBlocked }: { stepDef: any; isBlocked?: boolean }) => {
    const step = stepDef.step
    const isCurrent = currentStep === step
    const isCompleted = completedSteps.includes(step)

    return (
      <div
        className={`p-3 rounded-lg border mb-2 transition-all ${
          isBlocked
            ? "border-orange-200 dark:border-orange-800 bg-orange-50/50 dark:bg-orange-900/10 opacity-75"
            : isCurrent
              ? "border-[rgba(46,58,95,0.4)] dark:border-[rgba(62,78,111,0.5)] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)]"
              : isCompleted
                ? "border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {isCompleted ? (
                <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
              ) : isCurrent ? (
                <Clock className="h-4 w-4 text-[#3E4E6F] flex-shrink-0 animate-pulse" />
              ) : (
                <Circle className="h-4 w-4 text-slate-400 flex-shrink-0" />
              )}
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {stepDef.label}
              </h4>
            </div>
            {isBlocked && (
              <div className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400 mb-1">
                <AlertCircle className="h-3 w-3" />
                <span>Dépendances non complétées</span>
              </div>
            )}
            {stepDef.requiredDocuments && stepDef.requiredDocuments.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {stepDef.requiredDocuments.length} doc(s) requis
              </div>
            )}
          </div>
        </div>
        {isCurrent && !isBlocked && (
          <Link
            href={`/admin/trading/ventes/${saleId}/workflow/${step.toLowerCase()}`}
            className="mt-2 inline-block text-xs font-medium text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F]"
          >
            Compléter →
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {/* À faire */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Circle className="h-4 w-4 text-slate-400" />
            À faire
          </h3>
          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded">
            {todo.length}
          </span>
        </div>
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {todo.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
              Aucune étape à faire
            </p>
          ) : (
            todo.map((stepDef) => (
              <StepCard key={stepDef.step} stepDef={stepDef} isBlocked={stepDef.blocked} />
            ))
          )}
        </div>
      </div>
    </div>
  )
}

