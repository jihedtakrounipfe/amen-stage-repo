"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import {
  NotificationTrigger,
  NotificationRecipientType,
  NotificationStatus,
  BusinessUnit,
} from "@prisma/client"
import { NotificationChannel } from "@/lib/prisma-enums"
import { sendEmailNotification, sendClientAccessTokenEmail } from "@/lib/email-service"
import { generateClientAccessToken } from "@/app/actions/client-access-token"

export async function createNotificationRule(
  stepId: string,
  data: {
    trigger: NotificationTrigger
    condition?: any
    channels: NotificationChannel[]
    template: { subject: string; body: string }
    delay?: number
    recipients: Array<{
      type: NotificationRecipientType
      userId?: string
      roleKey?: string
      email?: string
    }>
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:update")

    const step = await prisma.workflowTemplateStep.findUnique({
      where: { id: stepId },
      include: { template: true },
    })

    if (!step) {
      return { error: "Étape introuvable" }
    }

    const rule = await prisma.notificationRule.create({
      data: {
        stepId,
        trigger: data.trigger,
        condition: data.condition ? JSON.parse(JSON.stringify(data.condition)) : null,
        channels: JSON.parse(JSON.stringify(data.channels)),
        template: JSON.parse(JSON.stringify(data.template)),
        delay: data.delay,
        isActive: true,
      },
    })

    // Créer les destinataires
    for (const recipient of data.recipients) {
      await prisma.notificationRecipient.create({
        data: {
          ruleId: rule.id,
          type: recipient.type,
          userId: recipient.userId,
          roleKey: recipient.roleKey,
          email: recipient.email,
        },
      })
    }

    revalidatePath(`/admin/trading/workflows/templates/${step.templateId}/steps/${stepId}`)
    return { success: true, rule }
  } catch (error: any) {
    console.error("Error creating notification rule:", error)
    return { error: error.message || "Erreur lors de la création de la règle de notification" }
  }
}

export async function updateNotificationRule(
  ruleId: string,
  data: {
    trigger?: NotificationTrigger
    condition?: any
    channels?: NotificationChannel[]
    template?: { subject: string; body: string }
    delay?: number
    isActive?: boolean
    recipients?: Array<{
      type: NotificationRecipientType
      userId?: string
      roleKey?: string
      email?: string
    }>
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:update")

    const rule = await prisma.notificationRule.findUnique({
      where: { id: ruleId },
      include: {
        step: {
          include: { template: true },
        },
      },
    })

    if (!rule) {
      return { error: "Règle de notification introuvable" }
    }

    // Mettre à jour la règle
    const updatedRule = await prisma.notificationRule.update({
      where: { id: ruleId },
      data: {
        ...(data.trigger && { trigger: data.trigger }),
        ...(data.condition !== undefined && {
          condition: data.condition ? JSON.parse(JSON.stringify(data.condition)) : null,
        }),
        ...(data.channels && { channels: JSON.parse(JSON.stringify(data.channels)) }),
        ...(data.template && { template: JSON.parse(JSON.stringify(data.template)) }),
        ...(data.delay !== undefined && { delay: data.delay }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
    })

    // Mettre à jour les destinataires si fournis
    if (data.recipients) {
      // Supprimer les anciens destinataires
      await prisma.notificationRecipient.deleteMany({
        where: { ruleId },
      })

      // Créer les nouveaux destinataires
      for (const recipient of data.recipients) {
        await prisma.notificationRecipient.create({
          data: {
            ruleId,
            type: recipient.type,
            userId: recipient.userId,
            roleKey: recipient.roleKey,
            email: recipient.email,
          },
        })
      }
    }

    revalidatePath(
      `/admin/trading/workflows/templates/${rule.step.templateId}/steps/${rule.stepId}`
    )
    return { success: true, rule: updatedRule }
  } catch (error: any) {
    console.error("Error updating notification rule:", error)
    return { error: error.message || "Erreur lors de la mise à jour de la règle de notification" }
  }
}

export async function deleteNotificationRule(ruleId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:update")

    const rule = await prisma.notificationRule.findUnique({
      where: { id: ruleId },
      include: {
        step: {
          include: { template: true },
        },
      },
    })

    if (!rule) {
      return { error: "Règle de notification introuvable" }
    }

    await prisma.notificationRule.delete({
      where: { id: ruleId },
    })

    revalidatePath(
      `/admin/trading/workflows/templates/${rule.step.templateId}/steps/${rule.stepId}`
    )
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting notification rule:", error)
    return { error: error.message || "Erreur lors de la suppression de la règle de notification" }
  }
}

export async function evaluateNotificationRules(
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
  const notifyClient = options?.notifyClient ?? false
  const user = await getSessionUser()
  try {
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: {
        sale: {
          include: {
            client: true,
          },
        },
        template: {
          include: {
            steps: {
              include: {
                notificationRules: {
                  where: {
                    isActive: true,
                    trigger: event,
                  },
                  include: {
                    recipients: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!workflow || !workflow.template) {
      return { success: false, error: "Workflow ou template introuvable" }
    }

    await assertPermission(user.id, `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`)

    // Trouver l'étape correspondante
    const step = workflow.template.steps.find((s) => s.stepKey === context.stepKey)
    if (!step) {
      return { success: false, error: "Étape introuvable dans le template" }
    }

    // Évaluer les règles de notification
    const rules = step.notificationRules
    const results = []

    for (const rule of rules) {
      // Évaluer les conditions si présentes
      if (rule.condition) {
        // TODO: Implémenter l'évaluation des conditions personnalisées
        // Pour l'instant, on accepte toutes les règles
      }

      // Déterminer les destinataires (filtrer les clients si notifyClient est false)
      let recipients = await resolveRecipients(rule.recipients, workflow)
      
      // Filtrer les clients si notifyClient est false (par défaut, seulement admins)
      if (!notifyClient) {
        recipients = recipients.filter(r => r.type !== "CLIENT")
      }

      // Envoyer les notifications
      const channels = rule.channels as NotificationChannel[]
      const sentChannels: NotificationChannel[] = []

      for (const channel of channels) {
        try {
          if (channel === NotificationChannel.IN_APP) {
            // Créer une notification in-app
            await createInAppNotification(workflowId, rule, recipients, context)
            sentChannels.push(channel)
          } else if (channel === NotificationChannel.EMAIL) {
            // Envoyer un email
            const template = rule.template as { subject: string; body: string }
            await sendEmailNotification(
              { template, trigger: rule.trigger },
              recipients,
              workflow,
              {
                ...context,
                businessUnit: workflow.sale?.businessUnit || BusinessUnit.AMEN,
              }
            )
            sentChannels.push(channel)

            // Générer et envoyer un token d'accès client si c'est une étape clé
            // et que le destinataire est le client
            const clientRecipients = recipients.filter((r) => r.type === "CLIENT")
            if (clientRecipients.length > 0) {
              const keyStepsForToken = ["ORDER_PLACED", "LOGISTICS_STARTED"]
              if (keyStepsForToken.includes(context.stepKey)) {
                try {
                  await generateAndSendClientAccessToken(workflow, clientRecipients, {
                    ...context,
                    businessUnit: workflow.sale?.businessUnit || BusinessUnit.AMEN,
                  })
                } catch (error: any) {
                  console.error("Error generating client access token:", error)
                  // Ne pas bloquer la notification si la génération du token échoue
                }
              }
            }
          }
        } catch (error: any) {
          console.error(`Error sending notification via ${channel}:`, error)
        }
      }

      // Logger la notification
      const log = await prisma.notificationLog.create({
        data: {
          workflowId,
          ruleId: rule.id,
          trigger: event,
          channels: JSON.parse(JSON.stringify(sentChannels)),
          recipients: JSON.parse(JSON.stringify(recipients)),
          status: sentChannels.length > 0 ? NotificationStatus.SENT : NotificationStatus.FAILED,
          sentAt: sentChannels.length > 0 ? new Date() : null,
          error: sentChannels.length === 0 ? "Échec de l'envoi" : null,
          metadata: JSON.parse(JSON.stringify(context)),
        },
      })

      results.push({ ruleId: rule.id, logId: log.id, success: sentChannels.length > 0 })
    }

    return { success: true, results }
  } catch (error: any) {
    console.error("Error evaluating notification rules:", error)
    return { success: false, error: error.message || "Erreur lors de l'évaluation des règles" }
  }
}

/**
 * Génère et envoie un token d'accès client
 */
async function generateAndSendClientAccessToken(
  workflow: any,
  recipients: Array<{ type: string; email: string; name?: string }>,
  context: any
) {
  if (!workflow.sale?.clientId) {
    return
  }

  const clientId = workflow.sale.clientId
  const saleId = workflow.saleId
  const dossierId = workflow.sale.dossierId || null

  // Vérifier si un token existe déjà pour cette opération
  const existingToken = await prisma.clientAccessToken.findFirst({
    where: {
      clientId,
      saleId: saleId || undefined,
      dossierId: dossierId || undefined,
      expiresAt: {
        gt: new Date(),
      },
    },
    orderBy: { createdAt: "desc" },
  })

  let accessToken: string
  if (existingToken) {
    accessToken = existingToken.token
  } else {
    // Générer un nouveau token
    const tokenResult = await generateClientAccessToken({
      clientId,
      saleId: saleId || undefined,
      dossierId: dossierId || undefined,
      expiresInDays: 90,
    })

    if (tokenResult.error || !tokenResult.token) {
      throw new Error(tokenResult.error || "Erreur lors de la génération du token")
    }

    accessToken = tokenResult.token.token
  }

  // Envoyer l'email avec le token à chaque destinataire client
  for (const recipient of recipients) {
    if (recipient.type === "CLIENT" && recipient.email) {
      await sendClientAccessTokenEmail(recipient, accessToken, {
        saleNumber: workflow.sale?.saleNumber,
        clientName: recipient.name || workflow.sale?.client?.name,
        operationId: saleId || dossierId,
        businessUnit: workflow.sale?.businessUnit || BusinessUnit.AMEN,
      })
    }
  }
}

async function resolveRecipients(
  recipients: Array<{
    type: NotificationRecipientType
    userId?: string | null
    roleKey?: string | null
    email?: string | null
  }>,
  workflow: any
): Promise<Array<{ type: string; email: string; name?: string }>> {
  const resolved: Array<{ type: string; email: string; name?: string }> = []

  for (const recipient of recipients) {
    switch (recipient.type) {
      case NotificationRecipientType.USER:
        if (recipient.userId) {
          const user = await prisma.user.findUnique({
            where: { id: recipient.userId },
          })
          if (user && user.email) {
            resolved.push({
              type: "USER",
              email: user.email,
              name: user.name || undefined,
            })
          }
        }
        break

      case NotificationRecipientType.ROLE:
        if (recipient.roleKey) {
          const users = await prisma.user.findMany({
            where: {
              userRoles: {
                some: {
                  role: {
                    key: recipient.roleKey,
                  },
                },
              },
            },
          })
          for (const user of users) {
            if (user.email) {
              resolved.push({
                type: "ROLE",
                email: user.email,
                name: user.name || undefined,
              })
            }
          }
        }
        break

      case NotificationRecipientType.CLIENT:
        if (workflow.sale?.client?.email) {
          resolved.push({
            type: "CLIENT",
            email: workflow.sale.client.email,
            name: workflow.sale.client.name || undefined,
          })
        }
        break

      case NotificationRecipientType.ADMIN_TEAM:
        const admins = await prisma.user.findMany({
          where: {
            userRoles: {
              some: {
                role: {
                  key: "admin",
                },
              },
            },
          },
        })
        for (const admin of admins) {
          if (admin.email) {
            resolved.push({
              type: "ADMIN_TEAM",
              email: admin.email,
              name: admin.name || undefined,
            })
          }
        }
        break
    }

    // Email personnalisé
    if (recipient.email) {
      resolved.push({
        type: "CUSTOM",
        email: recipient.email,
      })
    }
  }

  // Dédupliquer par email
  const unique = new Map<string, { type: string; email: string; name?: string }>()
  for (const r of resolved) {
    if (!unique.has(r.email)) {
      unique.set(r.email, r)
    }
  }

  return Array.from(unique.values())
}

async function createInAppNotification(
  workflowId: string,
  rule: any,
  recipients: Array<{ type: string; email: string; name?: string }>,
  context: any
) {
  // Pour l'instant, on log juste dans NotificationLog
  // Plus tard, on pourra créer un modèle Notification séparé pour les notifications in-app persistantes
  // Les notifications in-app seront chargées depuis NotificationLog avec status=SENT et channel incluant IN_APP
}

export async function getNotificationLogs(workflowId: string) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:read`
    )

    const logs = await prisma.notificationLog.findMany({
      where: { workflowId },
      include: {
        rule: {
          include: {
            step: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return { success: true, logs }
  } catch (error: any) {
    console.error("Error getting notification logs:", error)
    return { error: error.message || "Erreur lors de la récupération des logs" }
  }
}


