"use client"

import { useEffect, useState } from "react"
import { PaymentStatus } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { AlertCircle, Bell, DollarSign, Calendar, FileText, X } from "lucide-react"

interface WorkflowNotificationsProps {
  workflow: any
  sale: any
}

interface Notification {
  id: string
  type: "step" | "payment" | "transit" | "document"
  severity: "info" | "warning" | "error"
  title: string
  message: string
  actionUrl?: string
}

export function WorkflowNotifications({ workflow, sale }: WorkflowNotificationsProps) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  useEffect(() => {
    const newNotifications: Notification[] = []

    // Vérifier les étapes à compléter
    const completedSteps = Array.isArray(workflow.completedSteps)
      ? (workflow.completedSteps as string[])
      : []
    const currentStep = workflow.currentStep

    if (currentStep !== "COMPLETED" && !completedSteps.includes(currentStep)) {
      newNotifications.push({
        id: `step-${currentStep}`,
        type: "step",
        severity: "warning",
        title: "Étape en attente",
        message: `L'étape "${currentStep}" doit être complétée pour continuer le workflow.`,
        actionUrl: `/admin/trading/ventes/${sale.id}/workflow/${currentStep.toLowerCase()}`,
      })
    }

    // Vérifier les paiements en retard
    const paymentSchedule = Array.isArray(workflow.paymentSchedule) ? workflow.paymentSchedule : []
    const overduePayments = paymentSchedule.filter((schedule: any) => {
      if (schedule.status === "PAID") return false
      const dueDate = new Date(schedule.dueDate)
      return dueDate < new Date()
    })

    if (overduePayments.length > 0) {
      newNotifications.push({
        id: "payment-overdue",
        type: "payment",
        severity: "error",
        title: "Paiements en retard",
        message: `${overduePayments.length} paiement(s) en retard. Veuillez vérifier les échéances.`,
        actionUrl: `/admin/trading/ventes/${sale.id}/workflow/payments`,
      })
    }

    // Vérifier le statut de paiement
    if (
      workflow.clientPaymentStatus === PaymentStatus.OVERDUE ||
      workflow.supplierPaymentStatus === PaymentStatus.OVERDUE
    ) {
      newNotifications.push({
        id: "payment-status-overdue",
        type: "payment",
        severity: "error",
        title: "Statut de paiement en retard",
        message: "Le statut de paiement est marqué comme en retard.",
        actionUrl: `/admin/trading/ventes/${sale.id}/workflow/payments`,
      })
    }

    // Vérifier les documents manquants pour l'étape actuelle
    // (Cette logique pourrait être améliorée avec getRequiredDocuments)
    if (currentStep === "BL_PREPARED" && !workflow.blNumber) {
      newNotifications.push({
        id: "missing-bl",
        type: "document",
        severity: "warning",
        title: "Bill of Lading manquant",
        message: "Le numéro de B/L n'a pas été renseigné pour cette étape.",
        actionUrl: `/admin/trading/ventes/${sale.id}/workflow/${currentStep.toLowerCase()}`,
      })
    }

    // Vérifier les transits intermédiaires actifs
    const intermediateTransit = Array.isArray(workflow.intermediateTransit)
      ? (workflow.intermediateTransit as any[])
      : []
    const activeTransits = intermediateTransit.filter((transit: any) => {
      if (!transit.endDate) return true
      return new Date(transit.endDate) > new Date()
    })

    if (activeTransits.length > 0) {
      newNotifications.push({
        id: "active-transit",
        type: "transit",
        severity: "info",
        title: "Transit intermédiaire actif",
        message: `${activeTransits.length} transit(s) intermédiaire(s) en cours.`,
        actionUrl: `/admin/trading/ventes/${sale.id}/workflow`,
      })
    }

    // Vérifier les problèmes ouverts
    const openIssues = workflow.issues?.filter(
      (issue: any) => issue.status === "OPEN" || issue.status === "IN_PROGRESS"
    ) || []

    if (openIssues.length > 0) {
      const criticalIssues = openIssues.filter((issue: any) => issue.severity === "CRITICAL")
      if (criticalIssues.length > 0) {
        newNotifications.push({
          id: "critical-issues",
          type: "step",
          severity: "error",
          title: "Problèmes critiques",
          message: `${criticalIssues.length} problème(s) critique(s) nécessitent une attention immédiate.`,
          actionUrl: `/admin/trading/ventes/${sale.id}/workflow`,
        })
      }
    }

    setNotifications(newNotifications)
  }, [workflow, sale])

  const dismissNotification = (id: string) => {
    setDismissed((prev) => new Set([...prev, id]))
  }

  const visibleNotifications = notifications.filter((n) => !dismissed.has(n.id))

  if (visibleNotifications.length === 0) {
    return null
  }

  return (
    <div className="space-y-2">
      {visibleNotifications.map((notification) => {
        const severityColors = {
          info: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100",
          warning:
            "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-900 dark:text-yellow-100",
          error:
            "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100",
        }

        const icons = {
          step: FileText,
          payment: DollarSign,
          transit: Calendar,
          document: FileText,
        }

        const Icon = icons[notification.type] || Bell

        return (
          <div
            key={notification.id}
            className={`border rounded-lg p-3 flex items-start gap-3 ${severityColors[notification.severity]}`}
          >
            <Icon className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm mb-1">{notification.title}</div>
              <div className="text-sm opacity-90">{notification.message}</div>
              {notification.actionUrl && (
                <a
                  href={notification.actionUrl}
                  className="inline-block mt-2 text-sm font-medium underline hover:no-underline"
                >
                  Voir les détails →
                </a>
              )}
            </div>
            <button
              onClick={() => dismissNotification(notification.id)}
              className="flex-shrink-0 p-1 hover:opacity-70 transition-opacity"
              aria-label="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}


