"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { SharePermission } from "@prisma/client"
import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"
import { shareFailureLog } from "@/lib/share-failure"

/**
 * Génère un token public sécurisé
 */
function generatePublicToken(): string {
  return randomBytes(32).toString("base64url")
}

/**
 * Crée un partage de dossier
 */
export async function createDossierShare(data: {
  dossierId: string
  isPublic?: boolean
  password?: string
  expiresAt?: Date
  downloadLimit?: number
  sharedWithId?: string
  permission?: SharePermission
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:dossiers:read")

    // Vérifier que le dossier existe et appartient à Trading
    const dossier = await prisma.dossier.findUnique({
      where: { id: data.dossierId },
    })

    if (!dossier) {
      return { error: "Dossier introuvable" }
    }

    if (dossier.businessUnit !== "TRADING") {
      return { error: "Ce dossier n'appartient pas à Trading" }
    }

    // Vérifier les permissions : seul le propriétaire peut partager
    if (dossier.userId !== user.id) {
      return { error: "Vous n'êtes pas autorisé à partager ce dossier" }
    }

    // Hash du mot de passe si fourni
    let hashedPassword: string | null = null
    if (data.password) {
      hashedPassword = await bcrypt.hash(data.password, 10)
    }

    // Générer un token public si partage public
    const publicToken = data.isPublic ? generatePublicToken() : ""

    const share = await prisma.dossierShare.create({
      data: {
        dossierId: data.dossierId,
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
        dossier: {
          select: {
            id: true,
            status: true,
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

    revalidatePath("/admin/trading/dossiers")
    revalidatePath(`/admin/trading/dossiers/${data.dossierId}`)

    return {
      success: true,
      share,
      publicUrl: data.isPublic ? `/share/dossier/${publicToken}` : null,
    }
  } catch (error) {
    console.error(shareFailureLog("creation dossier", error))
    return { error: "Erreur lors de la création du partage" }
  }
}

/**
 * Lecture interne d'un partage de dossier par token (non exportée : le résultat contient le hash
 * du mot de passe et les URL des documents, il ne doit jamais être renvoyé tel quel à un appelant public).
 */
async function getDossierShareByToken(token: string) {
  try {
    if (typeof token !== "string" || !token || token.length > 128) {
      return { error: "Lien de partage invalide" }
    }
    const share = await prisma.dossierShare.findUnique({
      where: { publicToken: token },
      include: {
        dossier: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            documents: {
              select: {
                id: true,
                name: true,
                type: true,
                url: true,
                size: true,
                mimeType: true,
                createdAt: true,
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
  } catch (error) {
    console.error(shareFailureLog("lecture dossier", error))
    return { error: "Accès refusé" }
  }
}

/**
 * Valide l'accès à un partage de dossier
 */
export async function validateDossierShareAccess(
  token: string,
  password?: string
): Promise<{ valid: boolean; error?: string; share?: any }> {
  try {
    const result = await getDossierShareByToken(token)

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
      if (typeof password !== "string" || !password) {
        return { valid: false, error: "Mot de passe requis" }
      }

      const isPasswordValid = await bcrypt.compare(password, share.password)
      if (!isPasswordValid) {
        return { valid: false, error: "Mot de passe incorrect" }
      }
    }

    return { valid: true, share: { ...share, password: share.password ? "protected" : null } }
  } catch (error) {
    console.error(shareFailureLog("validation dossier", error))
    return { valid: false, error: "Accès refusé" }
  }
}

/**
 * Récupère tous les partages d'un dossier
 */
export async function getDossierShares(dossierId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:dossiers:read")

    const dossier = await prisma.dossier.findUnique({
      where: { id: dossierId },
    })

    if (!dossier) {
      return { error: "Dossier introuvable" }
    }

    // Vérifier que l'utilisateur est le propriétaire
    if (dossier.userId !== user.id) {
      return { error: "Vous n'êtes pas autorisé à voir les partages de ce dossier" }
    }

    const shares = await prisma.dossierShare.findMany({
      where: { dossierId },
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
  } catch (error) {
    console.error(shareFailureLog("liste dossiers", error))
    return { error: "Erreur lors de la récupération des partages" }
  }
}

/**
 * Met à jour un partage de dossier
 */
export async function updateDossierShare(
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
    await assertPermission(user.id, "trading:dossiers:read")

    const share = await prisma.dossierShare.findUnique({
      where: { id: shareId },
      include: { dossier: true },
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

    const updated = await prisma.dossierShare.update({
      where: { id: shareId },
      data: {
        ...(hashedPassword !== undefined && { password: hashedPassword }),
        ...(data.expiresAt !== undefined && { expiresAt: data.expiresAt }),
        ...(data.downloadLimit !== undefined && { downloadLimit: data.downloadLimit }),
        ...(data.permission && { permission: data.permission }),
      },
      include: {
        dossier: {
          select: {
            id: true,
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

    revalidatePath("/admin/trading/dossiers")
    revalidatePath(`/admin/trading/dossiers/${share.dossierId}`)

    return { success: true, share: updated }
  } catch (error) {
    console.error(shareFailureLog("modification dossier", error))
    return { error: "Erreur lors de la mise à jour du partage" }
  }
}

/**
 * Supprime un partage de dossier
 */
export async function deleteDossierShare(shareId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:dossiers:read")

    const share = await prisma.dossierShare.findUnique({
      where: { id: shareId },
      include: { dossier: true },
    })

    if (!share) {
      return { error: "Partage introuvable" }
    }

    // Vérifier que l'utilisateur est le créateur du partage
    if (share.createdById !== user.id) {
      return { error: "Vous n'êtes pas autorisé à supprimer ce partage" }
    }

    await prisma.dossierShare.delete({
      where: { id: shareId },
    })

    revalidatePath("/admin/trading/dossiers")
    revalidatePath(`/admin/trading/dossiers/${share.dossierId}`)

    return { success: true }
  } catch (error) {
    console.error(shareFailureLog("suppression dossier", error))
    return { error: "Erreur lors de la suppression du partage" }
  }
}



