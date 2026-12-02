"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { revalidatePath } from "next/cache"

/**
 * Ajoute une image de véhicule à une opération
 */
export async function addVehicleImage(operationId: string, imageUrl: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    // Vérifier si c'est une vente ou un dossier
    const sale = await prisma.sale.findUnique({
      where: { id: operationId },
    })

    const dossier = await prisma.dossier.findUnique({
      where: { id: operationId },
    })

    if (!sale && !dossier) {
      return { error: "Opération introuvable" }
    }

    // Récupérer les notes existantes
    const currentNotes = sale?.notes || dossier?.notes || "{}"
    let mediaData: any = {}

    try {
      mediaData = JSON.parse(currentNotes)
    } catch (e) {
      // Si ce n'est pas du JSON, on crée un nouvel objet
      mediaData = {}
    }

    // Ajouter l'image
    if (!mediaData.vehicleImages) {
      mediaData.vehicleImages = []
    }
    if (!mediaData.vehicleImages.includes(imageUrl)) {
      mediaData.vehicleImages.push(imageUrl)
    }

    // Mettre à jour selon le type
    if (sale) {
      await prisma.sale.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/trading/ventes/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    } else if (dossier) {
      await prisma.dossier.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/amen/dossiers/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    }

    return { success: true }
  } catch (error: any) {
    console.error("Error adding vehicle image:", error)
    return { error: error.message || "Erreur lors de l'ajout de l'image" }
  }
}

/**
 * Ajoute une vidéo de véhicule à une opération
 */
export async function addVehicleVideo(operationId: string, videoUrl: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    // Vérifier si c'est une vente ou un dossier
    const sale = await prisma.sale.findUnique({
      where: { id: operationId },
    })

    const dossier = await prisma.dossier.findUnique({
      where: { id: operationId },
    })

    if (!sale && !dossier) {
      return { error: "Opération introuvable" }
    }

    // Récupérer les notes existantes
    const currentNotes = sale?.notes || dossier?.notes || "{}"
    let mediaData: any = {}

    try {
      mediaData = JSON.parse(currentNotes)
    } catch (e) {
      mediaData = {}
    }

    // Ajouter la vidéo
    if (!mediaData.vehicleVideos) {
      mediaData.vehicleVideos = []
    }
    if (!mediaData.vehicleVideos.includes(videoUrl)) {
      mediaData.vehicleVideos.push(videoUrl)
    }

    // Mettre à jour selon le type
    if (sale) {
      await prisma.sale.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/trading/ventes/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    } else if (dossier) {
      await prisma.dossier.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/amen/dossiers/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    }

    return { success: true }
  } catch (error: any) {
    console.error("Error adding vehicle video:", error)
    return { error: error.message || "Erreur lors de l'ajout de la vidéo" }
  }
}

/**
 * Ajoute un rapport d'inspection à une opération
 */
export async function addInspectionReport(operationId: string, reportUrl: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    // Vérifier si c'est une vente ou un dossier
    const sale = await prisma.sale.findUnique({
      where: { id: operationId },
    })

    const dossier = await prisma.dossier.findUnique({
      where: { id: operationId },
    })

    if (!sale && !dossier) {
      return { error: "Opération introuvable" }
    }

    // Récupérer les notes existantes
    const currentNotes = sale?.notes || dossier?.notes || "{}"
    let mediaData: any = {}

    try {
      mediaData = JSON.parse(currentNotes)
    } catch (e) {
      mediaData = {}
    }

    // Ajouter le rapport
    mediaData.inspectionReport = reportUrl

    // Mettre à jour selon le type
    if (sale) {
      await prisma.sale.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/trading/ventes/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    } else if (dossier) {
      await prisma.dossier.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/amen/dossiers/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    }

    return { success: true }
  } catch (error: any) {
    console.error("Error adding inspection report:", error)
    return { error: error.message || "Erreur lors de l'ajout du rapport" }
  }
}

/**
 * Supprime un média d'une opération
 */
export async function removeVehicleMedia(
  operationId: string,
  mediaType: "image" | "video" | "report",
  mediaUrl: string
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    // Vérifier si c'est une vente ou un dossier
    const sale = await prisma.sale.findUnique({
      where: { id: operationId },
    })

    const dossier = await prisma.dossier.findUnique({
      where: { id: operationId },
    })

    if (!sale && !dossier) {
      return { error: "Opération introuvable" }
    }

    // Récupérer les notes existantes
    const currentNotes = sale?.notes || dossier?.notes || "{}"
    let mediaData: any = {}

    try {
      mediaData = JSON.parse(currentNotes)
    } catch (e) {
      return { error: "Aucun média trouvé" }
    }

    // Supprimer le média
    if (mediaType === "image" && mediaData.vehicleImages) {
      mediaData.vehicleImages = mediaData.vehicleImages.filter(
        (url: string) => url !== mediaUrl
      )
    } else if (mediaType === "video" && mediaData.vehicleVideos) {
      mediaData.vehicleVideos = mediaData.vehicleVideos.filter(
        (url: string) => url !== mediaUrl
      )
    } else if (mediaType === "report") {
      delete mediaData.inspectionReport
    }

    // Mettre à jour selon le type
    if (sale) {
      await prisma.sale.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/trading/ventes/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    } else if (dossier) {
      await prisma.dossier.update({
        where: { id: operationId },
        data: {
          notes: JSON.stringify(mediaData),
        },
      })
      revalidatePath(`/admin/amen/dossiers/${operationId}`)
      revalidatePath(`/amen/operation/${operationId}`)
    }

    return { success: true }
  } catch (error: any) {
    console.error("Error removing vehicle media:", error)
    return { error: error.message || "Erreur lors de la suppression du média" }
  }
}
