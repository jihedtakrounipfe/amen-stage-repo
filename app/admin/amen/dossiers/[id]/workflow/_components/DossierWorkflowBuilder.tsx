"use client"

import { useState, useEffect } from "react"
import { DossierStep } from "@prisma/client"
import { CheckCircle2, Circle, Clock, AlertCircle, ArrowRight, Lock } from "lucide-react"

interface DossierWorkflowBuilderProps {
  dossier: {
    id: string
    currentStep: DossierStep | null
    completedSteps?: string[] | null
  }
  workflowDef: {
    name: string
    description: string
    steps: Array<{
      step: string
      stepKey?: string
      label: string
      description: string
      required: boolean
      optional: boolean
      dependsOn?: string[]
      requiredDocuments?: string[]
    }>
  }
}

export function DossierWorkflowBuilder({ dossier, workflowDef }: DossierWorkflowBuilderProps) {
  const [selectedStep, setSelectedStep] = useState<string | null>(null)

  const completedSteps = Array.isArray(dossier.completedSteps)
    ? (dossier.completedSteps as string[])
    : []
  const currentStep = dossier.currentStep

  const getStepStatus = (step: string) => {
    const stepStr = step.toUpperCase()
    if (completedSteps.includes(stepStr)) return "completed"
    if (currentStep && currentStep.toString().toUpperCase() === stepStr) return "current"
    return "pending"
  }

  const canAccessStep = (step: string) => {
    const stepStr = step.toUpperCase()
    if (completedSteps.includes(stepStr)) return { canAccess: true }
    if (currentStep && currentStep.toString().toUpperCase() === stepStr) return { canAccess: true }

    const stepDef = workflowDef.steps.find((s) => (s.stepKey || s.step).toUpperCase() === stepStr)
    if (!stepDef || !stepDef.dependsOn) return { canAccess: true }

    // Une étape est accessible seulement si TOUTES ses dépendances sont complétées
    const missingDeps = stepDef.dependsOn.filter((dep) => !completedSteps.includes(dep.toUpperCase()))

    if (missingDeps.length > 0) {
      return {
        canAccess: false,
        reason: `Étapes dépendantes non complétées: ${missingDeps.join(", ")}`,
      }
    }

    return { canAccess: true }
  }

  return (
    <div className="border border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-amen-text-dark dark:text-slate-100">{workflowDef.name}</h3>
          <p className="text-sm text-amen-text-light dark:text-slate-400">{workflowDef.description}</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-amen-text-light dark:text-slate-400">Progression</div>
          <div className="text-2xl font-bold text-amen-primary">
            {workflowDef.steps.length > 0
              ? Math.round((completedSteps.length / workflowDef.steps.length) * 100)
              : 0}
            %
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {workflowDef.steps.map((stepDef: any, index: number) => {
          const stepKey = (stepDef.stepKey || stepDef.step).toUpperCase()
          const status = getStepStatus(stepKey)
          const access = canAccessStep(stepKey)
          const isSelected = selectedStep === stepKey

          return (
            <div
              key={stepKey}
              className={`relative p-4 rounded-lg border-2 transition-all ${
                isSelected
                  ? "border-amen-primary bg-amen-primary/10"
                  : status === "completed"
                    ? "border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10"
                    : status === "current"
                      ? "border-amen-primary bg-amen-primary/10"
                      : access.canAccess
                        ? "border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-800 hover:border-amen-primary cursor-pointer"
                        : "border-amen-gray-dark dark:border-slate-600 bg-amen-bg-soft dark:bg-slate-700/50 opacity-60 cursor-not-allowed"
              }`}
              onClick={() => {
                setSelectedStep(stepKey)
                if (access.canAccess) {
                  window.location.href = `/admin/amen/dossiers/${dossier.id}/workflow/${stepKey.toLowerCase()}`
                }
              }}
            >
              {/* Ligne de connexion */}
              {index < workflowDef.steps.length - 1 && (
                <div
                  className={`absolute left-6 top-16 w-0.5 h-8 ${
                    status === "completed"
                      ? "bg-green-300 dark:bg-green-700"
                      : "bg-amen-gray-dark dark:bg-slate-600"
                  }`}
                />
              )}

              <div className="flex items-start gap-4">
                {/* Icône de statut */}
                <div className="flex-shrink-0 relative">
                  {status === "completed" ? (
                    <div className="w-12 h-12 rounded-full bg-green-500 flex items-center justify-center">
                      <CheckCircle2 className="h-6 w-6 text-white" />
                    </div>
                  ) : status === "current" ? (
                    <div className="w-12 h-12 rounded-full bg-amen-primary flex items-center justify-center animate-pulse">
                      <Clock className="h-6 w-6 text-white" />
                    </div>
                  ) : access.canAccess ? (
                    <div className="w-12 h-12 rounded-full bg-amen-gray-dark dark:bg-slate-600 flex items-center justify-center">
                      <Circle className="h-6 w-6 text-amen-text-light dark:text-slate-400" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-amen-gray-dark dark:bg-slate-600 flex items-center justify-center">
                      <Lock className="h-6 w-6 text-amen-text-light dark:text-slate-400" />
                    </div>
                  )}
                  <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-amen-primary text-white text-xs font-bold flex items-center justify-center">
                    {index + 1}
                  </div>
                </div>

                {/* Contenu */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <h4 className="font-semibold text-amen-text-dark dark:text-slate-100">{stepDef.label}</h4>
                      <p className="text-sm text-amen-text-light dark:text-slate-400 mt-1">{stepDef.description}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {stepDef.optional && (
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 text-xs font-medium rounded">
                          Optionnel
                        </span>
                      )}
                      {!access.canAccess && (
                        <div title={access.reason}>
                          <AlertCircle className="h-4 w-4 text-orange-500" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Documents requis */}
                  {stepDef.requiredDocuments && stepDef.requiredDocuments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {stepDef.requiredDocuments.map((doc: string) => (
                        <span
                          key={doc}
                          className="px-2 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 text-xs rounded"
                        >
                          {doc}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Dépendances */}
                  {stepDef.dependsOn && stepDef.dependsOn.length > 0 && (
                    <div className="mt-2 text-xs text-amen-text-light dark:text-slate-400">
                      Dépend de: {stepDef.dependsOn.join(", ")}
                    </div>
                  )}

                  {/* Actions */}
                  {status === "current" && access.canAccess && (
                    <a
                      href={`/admin/amen/dossiers/${dossier.id}/workflow/${stepKey.toLowerCase()}`}
                      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-amen-primary hover:text-amen-primary-dark"
                    >
                      Compléter cette étape <ArrowRight className="h-4 w-4" />
                    </a>
                  )}
                  {status === "completed" && access.canAccess && (
                    <a
                      href={`/admin/amen/dossiers/${dossier.id}/workflow/${stepKey.toLowerCase()}`}
                      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-green-600 hover:text-green-700 dark:text-green-400"
                    >
                      Voir cette étape <ArrowRight className="h-4 w-4" />
                    </a>
                  )}
                  {status !== "current" && status !== "completed" && access.canAccess && (
                    <a
                      href={`/admin/amen/dossiers/${dossier.id}/workflow/${stepKey.toLowerCase()}`}
                      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-amen-text-light dark:text-slate-400 hover:text-amen-text-dark dark:hover:text-slate-200"
                    >
                      Accéder à cette étape <ArrowRight className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Légende */}
      <div className="mt-6 pt-6 border-t border-amen-gray-dark dark:border-slate-700">
        <div className="flex items-center gap-4 text-xs text-amen-text-light dark:text-slate-400">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <span>Complété</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amen-primary" />
            <span>En cours</span>
          </div>
          <div className="flex items-center gap-2">
            <Circle className="h-4 w-4 text-amen-text-light dark:text-slate-400" />
            <span>À venir</span>
          </div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-amen-text-light dark:text-slate-400" />
            <span>Bloqué</span>
          </div>
        </div>
      </div>
    </div>
  )
}
