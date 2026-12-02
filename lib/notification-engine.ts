/**
 * Moteur d'évaluation et d'envoi des notifications de workflow
 */

import { prisma } from "@/lib/prisma"
import { NotificationTrigger, NotificationStatus } from "@prisma/client"
import { evaluateNotificationRules } from "@/app/actions/workflow-notifications"

/**
 * Déclenche les notifications pour un événement de workflow
 */
export async function triggerWorkflowNotifications(
  workflowId: string,
  event: NotificationTrigger,
  context: {
    stepKey: string
    saleId: string
    [key: string]: any
  },
  options?: {
    notifyClient?: boolean // Par défaut false, ne notifie que les admins
  }
) {
  try {
    const result = await evaluateNotificationRules(workflowId, event, context, options)
    return result
  } catch (error: any) {
    console.error("Error triggering workflow notifications:", error)
    return { success: false, error: error.message }
  }
}

/**
 * Vérifie les étapes en retard et déclenche les notifications STEP_OVERDUE
 */
export async function checkOverdueSteps() {
  try {
    // Récupérer tous les workflows actifs
    const workflows = await prisma.saleWorkflow.findMany({
      where: {
        template: {
          isActive: true,
        },
      },
      include: {
        template: {
          include: {
            steps: {
              include: {
                notificationRules: {
                  where: {
                    isActive: true,
                    trigger: NotificationTrigger.STEP_OVERDUE,
                  },
                },
              },
            },
          },
        },
        sale: {
          include: {
            client: true,
          },
        },
      },
    })

    const now = new Date()
    const results = []

    for (const workflow of workflows) {
      if (!workflow.template) continue

      const completedSteps = Array.isArray(workflow.completedSteps)
        ? (workflow.completedSteps as any[])
        : []

      // Pour chaque étape du template
      for (const step of workflow.template.steps) {
        // Vérifier si l'étape est en retard
        const stepCompleted = completedSteps.find((cs: any) => {
          if (typeof cs === "string") {
            return cs === step.stepKey
          }
          return cs.step === step.stepKey || cs === step.stepKey
        })

        // Si l'étape n'est pas complétée et qu'elle a des règles STEP_OVERDUE
        if (!stepCompleted && step.notificationRules.length > 0) {
          // Vérifier si l'étape est accessible (dépendances satisfaites)
          const canAccess = await canAccessStep(step, completedSteps, workflow.template.steps)

          if (canAccess) {
            // Vérifier le délai
            for (const rule of step.notificationRules) {
              if (rule.delay) {
                // Calculer la date limite (basée sur l'ordre de l'étape ou une date de début)
                // Pour simplifier, on utilise l'ordre de l'étape comme proxy du temps
                // En production, on pourrait avoir une date de début pour chaque étape
                const hoursSinceStart = calculateHoursSinceStepStart(workflow, step)

                if (hoursSinceStart >= rule.delay) {
                  // Déclencher la notification
                  await triggerWorkflowNotifications(workflow.id, NotificationTrigger.STEP_OVERDUE, {
                    stepKey: step.stepKey,
                    saleId: workflow.saleId,
                    saleNumber: workflow.sale?.saleNumber,
                    clientName: workflow.sale?.client?.name,
                    stepLabel: step.label,
                    hoursOverdue: hoursSinceStart - rule.delay,
                  })

                  results.push({
                    workflowId: workflow.id,
                    stepKey: step.stepKey,
                    ruleId: rule.id,
                  })
                }
              }
            }
          }
        }
      }
    }

    return { success: true, results }
  } catch (error: any) {
    console.error("Error checking overdue steps:", error)
    return { success: false, error: error.message }
  }
}

/**
 * Vérifie les étapes bloquées et déclenche les notifications STEP_BLOCKED
 */
export async function checkBlockedSteps(workflowId: string) {
  try {
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: {
        template: {
          include: {
            steps: {
              include: {
                notificationRules: {
                  where: {
                    isActive: true,
                    trigger: NotificationTrigger.STEP_BLOCKED,
                  },
                },
              },
            },
          },
        },
        sale: {
          include: {
            client: true,
          },
        },
      },
    })

    if (!workflow || !workflow.template) {
      return { success: false, error: "Workflow ou template introuvable" }
    }

    const completedSteps = Array.isArray(workflow.completedSteps)
      ? (workflow.completedSteps as string[])
      : []

    const results = []

    // Pour chaque étape du template
    for (const step of workflow.template.steps) {
      // Vérifier si l'étape est bloquée (dépendances non satisfaites)
      const isBlocked = await isStepBlocked(step, completedSteps, workflow.template.steps)

      if (isBlocked && step.notificationRules.length > 0) {
        // Déclencher la notification
        await triggerWorkflowNotifications(workflow.id, NotificationTrigger.STEP_BLOCKED, {
          stepKey: step.stepKey,
          saleId: workflow.saleId,
          saleNumber: workflow.sale?.saleNumber,
          clientName: workflow.sale?.client?.name,
          stepLabel: step.label,
        })

        results.push({
          stepKey: step.stepKey,
          ruleIds: step.notificationRules.map((r) => r.id),
        })
      }
    }

    return { success: true, results }
  } catch (error: any) {
    console.error("Error checking blocked steps:", error)
    return { success: false, error: error.message }
  }
}

/**
 * Vérifie si une étape peut être accessible (dépendances satisfaites)
 */
async function canAccessStep(
  step: { dependsOn: any },
  completedSteps: any[],
  allSteps: Array<{ stepKey: string; dependsOn: any }>
): Promise<boolean> {
  if (!step.dependsOn) {
    return true
  }

  const dependsOn = Array.isArray(step.dependsOn) ? step.dependsOn : []
  if (dependsOn.length === 0) {
    return true
  }

  // Vérifier que toutes les dépendances sont complétées
  for (const depKey of dependsOn) {
    const depCompleted = completedSteps.some((cs: any) => {
      if (typeof cs === "string") {
        return cs === depKey
      }
      return cs.step === depKey || cs === depKey
    })

    if (!depCompleted) {
      return false
    }
  }

  return true
}

/**
 * Vérifie si une étape est bloquée
 */
async function isStepBlocked(
  step: { stepKey: string; dependsOn: any },
  completedSteps: any[],
  allSteps: Array<{ stepKey: string; dependsOn: any }>
): Promise<boolean> {
  // Une étape est bloquée si elle n'est pas complétée ET qu'elle a des dépendances non satisfaites
  const stepCompleted = completedSteps.some((cs: any) => {
    if (typeof cs === "string") {
      return cs === step.stepKey
    }
    return cs.step === step.stepKey || cs === step.stepKey
  })

  if (stepCompleted) {
    return false // L'étape est déjà complétée, donc pas bloquée
  }

  return !(await canAccessStep(step, completedSteps, allSteps))
}

/**
 * Calcule le nombre d'heures depuis le début d'une étape
 * Pour simplifier, on utilise l'ordre de l'étape comme proxy
 */
function calculateHoursSinceStepStart(workflow: any, step: any): number {
  // En production, on pourrait avoir une date de début pour chaque étape dans le workflow
  // Pour l'instant, on utilise une estimation basée sur l'ordre
  const workflowCreatedAt = workflow.createdAt
  const hoursSinceCreation = (Date.now() - workflowCreatedAt.getTime()) / (1000 * 60 * 60)

  // Estimation: chaque étape prend environ 24h
  const estimatedHours = step.order * 24

  return Math.max(0, hoursSinceCreation - estimatedHours)
}


