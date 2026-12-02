"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { BusinessUnit, DossierStatus, DossierStep } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { getSessionUser, assertPermission } from "@/lib/rbac"

export async function createDossier(vehicleId?: string) {
  try {
    const session = await auth()

    if (!session?.user) {
      return { error: "Non authentifié" }
    }

    const dossier = await prisma.dossier.create({
      data: {
        userId: session.user.id,
        vehicleId: vehicleId || null,
        businessUnit: "AMEN",
        status: DossierStatus.NOUVEAU,
        timeline: [
          {
            status: DossierStatus.NOUVEAU,
            date: new Date().toISOString(),
            note: "Dossier créé",
          },
        ],
      },
    })

    revalidatePath("/(amen)/dashboard")
    return { success: true, dossier }
  } catch (error) {
    console.error("Error creating dossier:", error)
    return { error: "Erreur lors de la création du dossier" }
  }
}

export async function updateDossierStatus(
  dossierId: string,
  status: DossierStatus,
  note?: string
) {
  try {
    const session = await auth()

    if (!session?.user) {
      return { error: "Non authentifié" }
    }

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier) {
      return { error: "Dossier non trouvé" }
    }

    // Ensure we only manage AMEN dossiers in this action (client dashboard scope)
    if (dossier.businessUnit !== "AMEN") {
      return { error: "Non autorisé" }
    }

    // Vérifier que l'utilisateur est propriétaire ou admin/agent
    if (
      dossier.userId !== session.user.id &&
      session.user.role !== "ADMIN" &&
      session.user.role !== "AGENT"
    ) {
      return { error: "Non autorisé" }
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      status,
      date: new Date().toISOString(),
      note: note || `Statut changé vers ${status}`,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        status,
        timeline,
      },
    })

    revalidatePath("/(amen)/dashboard")
    revalidatePath(`/(amen)/dashboard/dossier/${dossierId}`)
    return { success: true, dossier: updatedDossier }
  } catch (error) {
    console.error("Error updating dossier status:", error)
    return { error: "Erreur lors de la mise à jour du dossier" }
  }
}

export async function createTradingDossier(data: {
  userId: string
  vehicleId?: string
  notes?: string
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:dossiers:create")

    const dossier = await prisma.dossier.create({
      data: {
        userId: data.userId,
        vehicleId: data.vehicleId || null,
        businessUnit: BusinessUnit.TRADING,
        status: DossierStatus.NOUVEAU,
        notes: data.notes || null,
        timeline: [
          {
            status: DossierStatus.NOUVEAU,
            date: new Date().toISOString(),
            note: "Dossier créé",
          },
        ],
      },
    })

    revalidatePath("/admin/trading/dossiers")
    return { success: true, dossier }
  } catch (error: any) {
    console.error("Error creating trading dossier:", error)
    return { error: error.message || "Erreur lors de la création du dossier" }
  }
}

export async function updateTradingDossierStatus(
  dossierId: string,
  newStatus: DossierStatus,
  note?: string
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:dossiers:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier) {
      return { error: "Dossier non trouvé" }
    }

    if (dossier.businessUnit !== BusinessUnit.TRADING) {
      return { error: "Ce dossier n'appartient pas à Trading" }
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      status: newStatus,
      date: new Date().toISOString(),
      note: note || `Statut changé vers ${newStatus} via Kanban`,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        status: newStatus,
        timeline,
      },
    })

    revalidatePath("/admin/trading/dossiers")
    revalidatePath(`/admin/trading/dossiers/${dossierId}`)
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating trading dossier status:", error)
    return { error: error.message || "Erreur lors de la mise à jour du statut" }
  }
}

export async function updateAmenDossierStep(
  dossierId: string,
  data: {
    step: DossierStep | string
    notes?: string
    stepData?: any
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier) {
      return { error: "Dossier introuvable" }
    }

    if (dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Ce dossier n'appartient pas à AMEN" }
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    const stepStr = typeof data.step === "string" ? data.step : String(data.step)
    
    // Ajouter l'événement à la timeline
    timeline.push({
      type: "step_completed",
      step: stepStr,
      date: new Date().toISOString(),
      user: user.name || user.email,
      notes: data.notes || `Étape ${stepStr} complétée`,
      data: data.stepData,
    })

    // Déterminer la prochaine étape
    const stepOrder: Record<string, number> = {
      CONSEIL: 1,
      SOURCING: 2,
      TRANSFERT: 3,
      TRANSIT: 4,
      HOMOLOGATION: 5,
      LIVRAISON: 6,
    }
    
    const currentStepIndex = stepOrder[stepStr] || 0
    const nextStepIndex = currentStepIndex + 1
    const nextStep = Object.keys(stepOrder).find(
      (key) => stepOrder[key] === nextStepIndex
    ) as DossierStep | undefined

    // Mettre à jour le dossier
    const updateData: any = {
      currentStep: nextStep || null,
      timeline,
    }

    // Mettre à jour les données spécifiques selon l'étape
    if (stepStr === "CONSEIL" && data.stepData) {
      updateData.fcrData = data.stepData
    } else if (stepStr === "SOURCING" && data.stepData) {
      updateData.sourcingData = data.stepData
    } else if (stepStr === "TRANSFERT" && data.stepData) {
      updateData.transferData = data.stepData
    } else if (stepStr === "TRANSIT" && data.stepData) {
      updateData.transitData = data.stepData
    } else if (stepStr === "HOMOLOGATION" && data.stepData) {
      updateData.homologationData = data.stepData
    } else if (stepStr === "LIVRAISON" && data.stepData) {
      updateData.deliveryData = data.stepData
      updateData.status = DossierStatus.LIVRE
    }

    const updated = await prisma.dossier.update({
      where: { id: dossierId },
      data: updateData,
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath(`/admin/amen/dossiers/${dossierId}/workflow`)
    return { success: true, dossier: updated }
  } catch (error: any) {
    console.error("Error updating dossier step:", error)
    return { error: error.message || "Erreur lors de la mise à jour de l'étape" }
  }
}

export async function deleteAmenDossier(dossierId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:delete")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
      include: {
        _count: {
          select: {
            documents: true,
            invoices: true,
            quotes: true,
            proformas: true,
            orders: true,
            sales: true,
            expenses: true,
          },
        },
      },
    })

    if (!dossier) {
      return { error: "Dossier introuvable" }
    }

    if (dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Ce dossier n'appartient pas à AMEN" }
    }

    // Vérifier s'il y a des relations qui empêchent la suppression
    const hasRelations =
      dossier._count.documents > 0 ||
      dossier._count.invoices > 0 ||
      dossier._count.quotes > 0 ||
      dossier._count.proformas > 0 ||
      dossier._count.orders > 0 ||
      dossier._count.sales > 0 ||
      dossier._count.expenses > 0

    if (hasRelations) {
      return {
        error:
          "Impossible de supprimer ce dossier car il contient des documents, factures, devis, commandes, ventes ou dépenses associés",
      }
    }

    await prisma.dossier.delete({
      where: { id: dossierId },
    })

    revalidatePath("/admin/amen/dossiers")
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting amen dossier:", error)
    return { error: error.message || "Erreur lors de la suppression du dossier" }
  }
}

