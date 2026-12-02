"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { SharePermission } from "@prisma/client"
import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"

/**
 * Génère un token public sécurisé
 */
function generatePublicToken(): string {
  return randomBytes(32).toString("base64url")
}

/**
 * Crée un partage de document
 */
export async function createDocumentShare(data: {
  documentId: string
  isPublic?: boolean
  password?: string
  expiresAt?: Date
  downloadLimit?: number
  sharedWithId?: string
  permission?: SharePermission
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    // Vérifier que le document existe et appartient à Trading
    const document = await prisma.document.findUnique({
      where: { id: data.documentId },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    if (document.businessUnit !== "TRADING") {
      return { error: "Ce document n'appartient pas à Trading" }
    }

    // Vérifier les permissions : seul le propriétaire peut partager
    if (document.userId !== user.id && document.visibility === "PRIVATE") {
      return { error: "Vous n'êtes pas autorisé à partager ce document" }
    }

    // Hash du mot de passe si fourni
    let hashedPassword: string | null = null
    if (data.password) {
      hashedPassword = await bcrypt.hash(data.password, 10)
    }

    // Générer un token public si partage public
    const publicToken = data.isPublic ? generatePublicToken() : ""

    const share = await prisma.documentShare.create({
      data: {
        documentId: data.documentId,
        isPublic: data.isPublic || false,
        publicToken,
        password: hashedPassword,
        expiresAt: data.expiresAt,
        downloadLimit: data.downloadLimit,
        sharedWithId: data.sharedWithId,
        permission: data.permission || SharePermission.VIEW,
        createdById: user.id,
      },
      include: {
        document: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        sharedWith: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    revalidatePath("/admin/trading/documents")
    revalidatePath(`/admin/trading/documents/${data.documentId}`)

    return {
      success: true,
      share,
      publicUrl: data.isPublic ? `/share/${publicToken}` : null,
    }
  } catch (error: any) {
    console.error("Error creating document share:", error)
    return { error: error.message || "Erreur lors de la création du partage" }
  }
}

/**
 * Récupère un partage par son token public
 */
export async function getDocumentShareByToken(token: string) {
  try {
    const share = await prisma.documentShare.findUnique({
      where: { publicToken: token },
      include: {
        document: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
        },
      },
    })

    if (!share) {
      return { error: "Lien de partage invalide" }
    }

    if (!share.isPublic) {
      return { error: "Ce lien n'est pas public" }
    }

    return { success: true, share }
  } catch (error: any) {
    console.error("Error fetching document share:", error)
    return { error: error.message || "Erreur lors de la récupération du partage" }
  }
}

/**
 * Valide l'accès à un partage (mot de passe, expiration, limite)
 */
export async function validateShareAccess(
  token: string,
  password?: string
): Promise<{ valid: boolean; error?: string; share?: any }> {
  try {
    const result = await getDocumentShareByToken(token)

    if (result.error || !result.share) {
      return { valid: false, error: result.error }
    }

    const share = result.share

    // Vérifier l'expiration
    if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
      return { valid: false, error: "Ce lien de partage a expiré" }
    }

    // Vérifier la limite de téléchargements
    if (share.downloadLimit && share.downloadCount >= share.downloadLimit) {
      return { valid: false, error: "La limite de téléchargements a été atteinte" }
    }

    // Vérifier le mot de passe
    if (share.password) {
      if (!password) {
        return { valid: false, error: "Mot de passe requis" }
      }

      const isPasswordValid = await bcrypt.compare(password, share.password)
      if (!isPasswordValid) {
        return { valid: false, error: "Mot de passe incorrect" }
      }
    }

    return { valid: true, share }
  } catch (error: any) {
    console.error("Error validating share access:", error)
    return { valid: false, error: error.message || "Erreur lors de la validation" }
  }
}

/**
 * Incrémente le compteur de téléchargements
 */
export async function incrementShareDownloadCount(token: string) {
  try {
    await prisma.documentShare.update({
      where: { publicToken: token },
      data: {
        downloadCount: {
          increment: 1,
        },
      },
    })

    return { success: true }
  } catch (error: any) {
    console.error("Error incrementing download count:", error)
    return { error: error.message || "Erreur lors de la mise à jour" }
  }
}

/**
 * Récupère tous les partages d'un document
 */
export async function getDocumentShares(documentId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const document = await prisma.document.findUnique({
      where: { id: documentId },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    // Vérifier que l'utilisateur est le propriétaire
    if (document.userId !== user.id) {
      return { error: "Vous n'êtes pas autorisé à voir les partages de ce document" }
    }

    const shares = await prisma.documentShare.findMany({
      where: { documentId },
      include: {
        sharedWith: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return { success: true, shares }
  } catch (error: any) {
    console.error("Error fetching document shares:", error)
    return { error: error.message || "Erreur lors de la récupération des partages" }
  }
}

/**
 * Met à jour un partage
 */
export async function updateDocumentShare(
  shareId: string,
  data: {
    password?: string | null
    expiresAt?: Date | null
    downloadLimit?: number | null
    permission?: SharePermission
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const share = await prisma.documentShare.findUnique({
      where: { id: shareId },
      include: { document: true },
    })

    if (!share) {
      return { error: "Partage introuvable" }
    }

    // Vérifier que l'utilisateur est le créateur du partage
    if (share.createdById !== user.id) {
      return { error: "Vous n'êtes pas autorisé à modifier ce partage" }
    }

    // Hash du nouveau mot de passe si fourni
    let hashedPassword: string | null | undefined = undefined
    if (data.password !== undefined) {
      if (data.password) {
        hashedPassword = await bcrypt.hash(data.password, 10)
      } else {
        hashedPassword = null
      }
    }

    const updated = await prisma.documentShare.update({
      where: { id: shareId },
      data: {
        ...(hashedPassword !== undefined && { password: hashedPassword }),
        ...(data.expiresAt !== undefined && { expiresAt: data.expiresAt }),
        ...(data.downloadLimit !== undefined && { downloadLimit: data.downloadLimit }),
        ...(data.permission && { permission: data.permission }),
      },
      include: {
        document: {
          select: {
            id: true,
            name: true,
          },
        },
        sharedWith: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    revalidatePath("/admin/trading/documents")
    revalidatePath(`/admin/trading/documents/${share.documentId}`)

    return { success: true, share: updated }
  } catch (error: any) {
    console.error("Error updating document share:", error)
    return { error: error.message || "Erreur lors de la mise à jour du partage" }
  }
}

/**
 * Supprime un partage
 */
export async function deleteDocumentShare(shareId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const share = await prisma.documentShare.findUnique({
      where: { id: shareId },
      include: { document: true },
    })

    if (!share) {
      return { error: "Partage introuvable" }
    }

    // Vérifier que l'utilisateur est le créateur du partage
    if (share.createdById !== user.id) {
      return { error: "Vous n'êtes pas autorisé à supprimer ce partage" }
    }

    await prisma.documentShare.delete({
      where: { id: shareId },
    })

    revalidatePath("/admin/trading/documents")
    revalidatePath(`/admin/trading/documents/${share.documentId}`)

    return { success: true }
  } catch (error: any) {
    console.error("Error deleting document share:", error)
    return { error: error.message || "Erreur lors de la suppression du partage" }
  }
}



