"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit, DossierStep, RegimeType, RiskLevel } from "@prisma/client"

export async function updateAmenDossierStep(
  dossierId: string,
  step: DossierStep,
  note?: string
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: "info",
      title: `Étape changée vers ${step}`,
      description: note || `Le dossier est maintenant à l'étape ${step}`,
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        currentStep: step,
        timeline,
      },
    })

    revalidatePath("/admin/amen/dossiers")
    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating dossier step:", error)
    return { error: error.message || "Erreur lors de la mise à jour de l'étape" }
  }
}

export async function updateAmenDossierFCRData(
  dossierId: string,
  fcrData: {
    eligible?: boolean
    economies?: number
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:fcr:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const existingFCR = dossier.fcrData as any || {}
    const updatedFCR = { ...existingFCR, ...fcrData }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: "success",
      title: "Données FCR mises à jour",
      description: fcrData.eligible 
        ? `Éligible FCR - Économies estimées: ${fcrData.economies?.toLocaleString()} TND`
        : "Données FCR mises à jour",
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        fcrData: updatedFCR,
        regimeType: fcrData.eligible ? RegimeType.FCR : dossier.regimeType,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath("/admin/amen/fcr")
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating FCR data:", error)
    return { error: error.message || "Erreur lors de la mise à jour des données FCR" }
  }
}

export async function updateAmenDossierSourcingData(
  dossierId: string,
  sourcingData: {
    fournisseur?: string
    prix?: number
    devise?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:sourcing:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const existingSourcing = dossier.sourcingData as any || {}
    const updatedSourcing = { ...existingSourcing, ...sourcingData }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: "info",
      title: "Données sourcing mises à jour",
      description: sourcingData.fournisseur 
        ? `Fournisseur: ${sourcingData.fournisseur} - Prix: ${sourcingData.prix?.toLocaleString()} ${sourcingData.devise || "USD"}`
        : "Données sourcing mises à jour",
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        sourcingData: updatedSourcing,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath("/admin/amen/sourcing")
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating sourcing data:", error)
    return { error: error.message || "Erreur lors de la mise à jour des données sourcing" }
  }
}

export async function updateAmenDossierTransferData(
  dossierId: string,
  transferData: {
    montant?: number
    devise?: string
    statut?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const existingTransfer = dossier.transferData as any || {}
    const updatedTransfer = { ...existingTransfer, ...transferData }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: transferData.statut === "complet" ? "success" : "info",
      title: "Données transfert mises à jour",
      description: transferData.statut 
        ? `Statut: ${transferData.statut} - Montant: ${transferData.montant?.toLocaleString()} ${transferData.devise || "USD"}`
        : "Données transfert mises à jour",
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        transferData: updatedTransfer,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating transfer data:", error)
    return { error: error.message || "Erreur lors de la mise à jour des données transfert" }
  }
}

export async function updateAmenDossierTransitData(
  dossierId: string,
  transitData: {
    dateDepart?: string
    dateArrivee?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const existingTransit = dossier.transitData as any || {}
    const updatedTransit = { ...existingTransit, ...transitData }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: "info",
      title: "Données transit mises à jour",
      description: transitData.dateDepart 
        ? `Départ: ${new Date(transitData.dateDepart).toLocaleDateString("fr-FR")} - Arrivée prévue: ${transitData.dateArrivee ? new Date(transitData.dateArrivee).toLocaleDateString("fr-FR") : "Non définie"}`
        : "Données transit mises à jour",
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        transitData: updatedTransit,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath("/admin/amen/administratif")
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating transit data:", error)
    return { error: error.message || "Erreur lors de la mise à jour des données transit" }
  }
}

export async function updateAmenDossierHomologationData(
  dossierId: string,
  homologationData: {
    statutATI?: string
    conforme?: boolean
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:risques:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const existingHomologation = dossier.homologationData as any || {}
    const updatedHomologation = { ...existingHomologation, ...homologationData }

    // Mettre à jour le niveau de risque si non conforme
    let riskLevel = dossier.riskLevel
    if (homologationData.conforme === false) {
      riskLevel = RiskLevel.HIGH
    } else if (homologationData.conforme === true && dossier.riskLevel === RiskLevel.HIGH) {
      riskLevel = RiskLevel.LOW
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: homologationData.conforme ? "success" : "warning",
      title: "Données homologation mises à jour",
      description: homologationData.statutATI 
        ? `Statut ATI: ${homologationData.statutATI} - Conforme: ${homologationData.conforme ? "Oui" : "Non"}`
        : "Données homologation mises à jour",
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        homologationData: updatedHomologation,
        riskLevel,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath("/admin/amen/risques")
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating homologation data:", error)
    return { error: error.message || "Erreur lors de la mise à jour des données homologation" }
  }
}

export async function updateAmenDossierDeliveryData(
  dossierId: string,
  deliveryData: {
    datePrevue?: string
    dateEffective?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const existingDelivery = dossier.deliveryData as any || {}
    const updatedDelivery = { ...existingDelivery, ...deliveryData }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: deliveryData.dateEffective ? "success" : "info",
      title: "Données livraison mises à jour",
      description: deliveryData.dateEffective 
        ? `Livraison effectuée le ${new Date(deliveryData.dateEffective).toLocaleDateString("fr-FR")}`
        : deliveryData.datePrevue 
        ? `Livraison prévue le ${new Date(deliveryData.datePrevue).toLocaleDateString("fr-FR")}`
        : "Données livraison mises à jour",
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        deliveryData: updatedDelivery,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating delivery data:", error)
    return { error: error.message || "Erreur lors de la mise à jour des données livraison" }
  }
}

export async function assignAmenDossierPartner(
  dossierId: string,
  partnerId: string
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:partenaires:manage")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const partner = await prisma.logisticPartner.findUnique({
      where: { id: partnerId },
    })

    if (!partner || partner.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Partenaire non trouvé ou non autorisé" }
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: "info",
      title: "Partenaire logistique assigné",
      description: `Partenaire: ${partner.name}`,
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        partnerId,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath("/admin/amen/partenaires")
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error assigning partner:", error)
    return { error: error.message || "Erreur lors de l'assignation du partenaire" }
  }
}

export async function updateAmenDossierRiskLevel(
  dossierId: string,
  riskLevel: RiskLevel,
  alerts?: any
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:risques:update")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Dossier non trouvé ou non autorisé" }
    }

    const timeline = Array.isArray(dossier.timeline) ? dossier.timeline : []
    timeline.push({
      type: riskLevel === RiskLevel.HIGH ? "error" : riskLevel === RiskLevel.MEDIUM ? "warning" : "info",
      title: "Niveau de risque mis à jour",
      description: `Niveau de risque: ${riskLevel}`,
      date: new Date().toISOString(),
      user: user.name || user.email,
    })

    const updatedDossier = await prisma.dossier.update({
      where: { id: dossierId },
      data: {
        riskLevel,
        riskAlerts: alerts || dossier.riskAlerts,
        timeline,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${dossierId}`)
    revalidatePath("/admin/amen/risques")
    return { success: true, dossier: updatedDossier }
  } catch (error: any) {
    console.error("Error updating risk level:", error)
    return { error: error.message || "Erreur lors de la mise à jour du niveau de risque" }
  }
}


