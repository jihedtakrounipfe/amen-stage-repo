"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit, SaleType } from "@prisma/client"

export async function createWorkflowTemplate(data: {
  name: string
  description?: string
  saleType: SaleType
  businessUnit: BusinessUnit
  isDefault?: boolean
  isActive?: boolean
}) {
  try {
    const user = await getSessionUser()
    const buKey = data.businessUnit.toLowerCase()
    await assertPermission(user.id, `${buKey}:workflows:update`)

    // Si c'est un template par défaut, désactiver les autres templates par défaut du même type et businessUnit
    if (data.isDefault) {
      await prisma.workflowTemplate.updateMany({
        where: {
          businessUnit: data.businessUnit,
          saleType: data.saleType,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      })
    }

    const template = await prisma.workflowTemplate.create({
      data: {
        name: data.name,
        description: data.description,
        saleType: data.saleType,
        businessUnit: data.businessUnit,
        isDefault: data.isDefault ?? false,
        isActive: data.isActive ?? true,
      },
    })

    revalidatePath(`/admin/${buKey}/workflows/templates`)
    return { success: true, template }
  } catch (error: any) {
    console.error("Error creating workflow template:", error)
    return { error: error.message || "Erreur lors de la création du template" }
  }
}

export async function updateWorkflowTemplate(
  id: string,
  data: {
    name?: string
    description?: string
    saleType?: SaleType
    isDefault?: boolean
    isActive?: boolean
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:update")

    // Si on définit ce template comme défaut, désactiver les autres
    if (data.isDefault) {
      const template = await prisma.workflowTemplate.findUnique({
        where: { id },
      })
      if (template) {
        await prisma.workflowTemplate.updateMany({
          where: {
            saleType: template.saleType,
            isDefault: true,
            id: { not: id },
          },
          data: {
            isDefault: false,
          },
        })
      }
    }

    const template = await prisma.workflowTemplate.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.saleType && { saleType: data.saleType }),
        ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
    })

    revalidatePath("/admin/trading/workflows/templates")
    revalidatePath(`/admin/trading/workflows/templates/${id}`)
    return { success: true, template }
  } catch (error: any) {
    console.error("Error updating workflow template:", error)
    return { error: error.message || "Erreur lors de la mise à jour du template" }
  }
}

export async function deleteWorkflowTemplate(id: string) {
  try {
    const user = await getSessionUser()
    
    // Récupérer le template pour connaître son businessUnit
    const template = await prisma.workflowTemplate.findUnique({
      where: { id },
    })
    
    if (!template) {
      return { error: "Template introuvable" }
    }
    
    const buKey = template.businessUnit.toLowerCase()
    await assertPermission(user.id, `${buKey}:workflows:update`)

    // Vérifier qu'aucun workflow n'utilise ce template
    const workflowsUsingTemplate = await prisma.saleWorkflow.count({
      where: { templateId: id },
    })

    if (workflowsUsingTemplate > 0) {
      return {
        error: `Ce template est utilisé par ${workflowsUsingTemplate} workflow(s). Supprimez d'abord ces workflows.`,
      }
    }

    await prisma.workflowTemplate.delete({
      where: { id },
    })

    revalidatePath(`/admin/${buKey}/workflows/templates`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting workflow template:", error)
    return { error: error.message || "Erreur lors de la suppression du template" }
  }
}

export async function createWorkflowStep(
  templateId: string,
  data: {
    stepKey: string
    label: string
    description: string
    order: number
    required?: boolean
    optional?: boolean
    dependsOn?: string[]
    requiredDocuments?: string[]
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:update")

    // Vérifier que le template existe
    const template = await prisma.workflowTemplate.findUnique({
      where: { id: templateId },
    })

    if (!template) {
      return { error: "Template introuvable" }
    }

    // Vérifier que stepKey est unique dans ce template
    const existing = await prisma.workflowTemplateStep.findUnique({
      where: {
        templateId_stepKey: {
          templateId,
          stepKey: data.stepKey,
        },
      },
    })

    if (existing) {
      return { error: `Une étape avec la clé "${data.stepKey}" existe déjà dans ce template` }
    }

    const step = await prisma.workflowTemplateStep.create({
      data: {
        templateId,
        stepKey: data.stepKey,
        label: data.label,
        description: data.description,
        order: data.order,
        required: data.required ?? true,
        optional: data.optional ?? false,
        dependsOn: data.dependsOn ? JSON.parse(JSON.stringify(data.dependsOn)) : null,
        requiredDocuments: data.requiredDocuments
          ? JSON.parse(JSON.stringify(data.requiredDocuments))
          : null,
      },
    })

    const buKey = template.businessUnit.toLowerCase()
    revalidatePath(`/admin/${buKey}/workflows/templates/${templateId}`)
    return { success: true, step }
  } catch (error: any) {
    console.error("Error creating workflow step:", error)
    return { error: error.message || "Erreur lors de la création de l'étape" }
  }
}

export async function updateWorkflowStep(
  stepId: string,
  data: {
    stepKey?: string
    label?: string
    description?: string
    order?: number
    required?: boolean
    optional?: boolean
    dependsOn?: string[]
    requiredDocuments?: string[]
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

    // Si on change stepKey, vérifier l'unicité
    if (data.stepKey && data.stepKey !== step.stepKey) {
      const existing = await prisma.workflowTemplateStep.findUnique({
        where: {
          templateId_stepKey: {
            templateId: step.templateId,
            stepKey: data.stepKey,
          },
        },
      })

      if (existing) {
        return { error: `Une étape avec la clé "${data.stepKey}" existe déjà dans ce template` }
      }
    }

    const updatedStep = await prisma.workflowTemplateStep.update({
      where: { id: stepId },
      data: {
        ...(data.stepKey && { stepKey: data.stepKey }),
        ...(data.label && { label: data.label }),
        ...(data.description && { description: data.description }),
        ...(data.order !== undefined && { order: data.order }),
        ...(data.required !== undefined && { required: data.required }),
        ...(data.optional !== undefined && { optional: data.optional }),
        ...(data.dependsOn !== undefined && {
          dependsOn: data.dependsOn ? JSON.parse(JSON.stringify(data.dependsOn)) : null,
        }),
        ...(data.requiredDocuments !== undefined && {
          requiredDocuments: data.requiredDocuments
            ? JSON.parse(JSON.stringify(data.requiredDocuments))
            : null,
        }),
      },
    })

    const buKey = step.template.businessUnit.toLowerCase()
    revalidatePath(`/admin/${buKey}/workflows/templates/${step.templateId}`)
    return { success: true, step: updatedStep }
  } catch (error: any) {
    console.error("Error updating workflow step:", error)
    return { error: error.message || "Erreur lors de la mise à jour de l'étape" }
  }
}

export async function deleteWorkflowStep(stepId: string) {
  try {
    const user = await getSessionUser()

    const step = await prisma.workflowTemplateStep.findUnique({
      where: { id: stepId },
      include: { template: true },
    })

    if (!step) {
      return { error: "Étape introuvable" }
    }
    
    const buKey = step.template.businessUnit.toLowerCase()
    await assertPermission(user.id, `${buKey}:workflows:update`)

    // Vérifier qu'aucune autre étape ne dépend de celle-ci
    const stepsDependingOnThis = await prisma.workflowTemplateStep.findMany({
      where: {
        templateId: step.templateId,
        dependsOn: {
          path: "$[*]",
          array_contains: step.stepKey,
        },
      },
    })

    if (stepsDependingOnThis.length > 0) {
      return {
        error: `Cette étape est une dépendance de ${stepsDependingOnThis.length} autre(s) étape(s). Supprimez d'abord ces dépendances.`,
      }
    }

    await prisma.workflowTemplateStep.delete({
      where: { id: stepId },
    })

    revalidatePath(`/admin/trading/workflows/templates/${step.templateId}`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting workflow step:", error)
    return { error: error.message || "Erreur lors de la suppression de l'étape" }
  }
}

export async function reorderWorkflowSteps(templateId: string, stepIds: string[]) {
  try {
    const user = await getSessionUser()
    
    // Récupérer le template pour connaître son businessUnit
    const template = await prisma.workflowTemplate.findUnique({
      where: { id: templateId },
    })
    
    if (!template) {
      return { error: "Template introuvable" }
    }
    
    const buKey = template.businessUnit.toLowerCase()
    await assertPermission(user.id, `${buKey}:workflows:update`)

    // Mettre à jour l'ordre de chaque étape
    const updates = stepIds.map((stepId, index) =>
      prisma.workflowTemplateStep.update({
        where: { id: stepId },
        data: { order: index + 1 },
      })
    )

    await Promise.all(updates)

    revalidatePath(`/admin/${buKey}/workflows/templates/${templateId}`)
    return { success: true }
  } catch (error: any) {
    console.error("Error reordering workflow steps:", error)
    return { error: error.message || "Erreur lors du réordonnancement des étapes" }
  }
}

export async function duplicateWorkflowTemplate(id: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:update")

    const template = await prisma.workflowTemplate.findUnique({
      where: { id },
      include: {
        steps: {
          orderBy: { order: "asc" },
        },
      },
    })

    if (!template) {
      return { error: "Template introuvable" }
    }

    // Créer le nouveau template
    const newTemplate = await prisma.workflowTemplate.create({
      data: {
        name: `${template.name} (Copie)`,
        description: template.description,
        saleType: template.saleType,
        isDefault: false, // La copie n'est jamais par défaut
        isActive: template.isActive,
      },
    })

    // Dupliquer les étapes
    for (const step of template.steps) {
      await prisma.workflowTemplateStep.create({
        data: {
          templateId: newTemplate.id,
          stepKey: step.stepKey,
          label: step.label,
          description: step.description,
          order: step.order,
          required: step.required,
          optional: step.optional,
          dependsOn: step.dependsOn,
          requiredDocuments: step.requiredDocuments,
        },
      })
    }

    const buKey = template.businessUnit.toLowerCase()
    revalidatePath(`/admin/${buKey}/workflows/templates`)
    return { success: true, template: newTemplate }
  } catch (error: any) {
    console.error("Error duplicating workflow template:", error)
    return { error: error.message || "Erreur lors de la duplication du template" }
  }
}




