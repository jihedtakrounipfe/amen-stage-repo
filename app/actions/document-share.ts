"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { SharePermission } from "@prisma/client"
import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"
import { randomBytes } from "crypto"
import { cookies } from "next/headers"
import { shareFailureLog } from "@/lib/share-failure"
import { shareCookieUnlocks, shareUnlockCookieName } from "@/lib/share-access"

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
  } catch (error) {
    console.error(shareFailureLog("creation document", error))
    return { error: "Erreur lors de la création du partage" }
  }
}

async function loadPublicShare(token: string) {
  if (typeof token !== "string" || !token || token.length > 128) return null
  const share = await prisma.documentShare.findUnique({
    where: { publicToken: token },
    include: {
      document: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  })
  return share?.isPublic ? share : null
}

type LoadedShare = NonNullable<Awaited<ReturnType<typeof loadPublicShare>>>

/** Cookie signé posé par POST /api/share/[token] après un mot de passe correct. */
async function shareUnlockedByCookie(token: string, passwordHash?: string | null) {
  try {
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? ""
    const jar = await cookies()
    return shareCookieUnlocks(token, jar.get(shareUnlockCookieName(token))?.value, secret, {
      binding: passwordHash ?? undefined,
    })
  } catch {
    // Hors contexte Next (ex. appel direct du handler en tests HTTP) : pas de cookie lisible.
    return false
  }
}

/** Empreinte de binding pour le cookie de déverrouillage (hash stocké, jamais le mot de passe clair). */
export async function shareUnlockBinding(token: string): Promise<string | null> {
  const share = await loadPublicShare(token)
  return share?.password ?? null
}

/** Vérifie un cookie de déverrouillage fourni par la requête HTTP (routes API). */
export async function verifyShareUnlockCookie(token: string, cookie: string | undefined): Promise<boolean> {
  const binding = await shareUnlockBinding(token)
  if (binding === null) {
    const share = await loadPublicShare(token)
    return Boolean(share && !share.password)
  }
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? ""
  return shareCookieUnlocks(token, cookie, secret, { binding })
}

/**
 * Ces fonctions sont aussi des Server Actions publiques : le hash du mot de passe ne sort jamais,
 * et l'URL de stockage n'est rendue que si le partage est réellement ouvert (non expiré, déverrouillé).
 */
function redactShare(share: LoadedShare, unlocked: boolean) {
  const expired = Boolean(share.expiresAt && new Date(share.expiresAt) < new Date())
  const exhausted = Boolean(share.downloadLimit && share.downloadCount >= share.downloadLimit)
  const fileVisible = unlocked && !expired && !exhausted
  return {
    ...share,
    password: share.password ? "protected" : null,
    document: { ...share.document, url: fileVisible ? share.document.url : "" },
  }
}

/**
 * Récupère un partage par son token public
 */
export async function getDocumentShareByToken(token: string) {
  try {
    const share = await loadPublicShare(token)

    if (!share) {
      return { error: "Lien de partage invalide" }
    }

    const unlocked = share.password ? await shareUnlockedByCookie(token, share.password) : true
    return { success: true, share: redactShare(share, unlocked) }
  } catch {
    console.error("share lookup failed")
    return { error: "Accès refusé" }
  }
}

/**
 * Valide l'accès à un partage (mot de passe, expiration, limite).
 * `passwordVerified` n'est honoré que si le cookie de déverrouillage signé est présent et valide.
 */
export async function validateShareAccess(
  token: string,
  password?: string,
  options?: { passwordVerified?: boolean; unlockVerified?: boolean }
): Promise<{ valid: boolean; error?: string; share?: any }> {
  try {
    const share = await loadPublicShare(token)

    if (!share) {
      return { valid: false, error: "Lien de partage invalide" }
    }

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
      // unlockVerified : le caller a déjà validé le cookie via Request (routes API / page).
      const cookieUnlocked = options?.unlockVerified
        ? true
        : options?.passwordVerified
          ? await shareUnlockedByCookie(token, share.password)
          : false
      if (!cookieUnlocked) {
        if (typeof password !== "string" || !password) {
          return { valid: false, error: "Mot de passe requis" }
        }

        const isPasswordValid = await bcrypt.compare(password, share.password)
        if (!isPasswordValid) {
          return { valid: false, error: "Mot de passe incorrect" }
        }
      }
    }

    return { valid: true, share: redactShare(share, true) }
  } catch {
    console.error("share validation failed")
    return { valid: false, error: "Accès refusé" }
  }
}

export async function claimShareDownload(token: string) {
  try {
    const share = await loadPublicShare(token)
    if (!share) return { claimed: false }
    if (share.password && !(await shareUnlockedByCookie(token, share.password))) return { claimed: false }
    const updated = await prisma.$executeRaw`
      UPDATE document_shares
      SET downloadCount = downloadCount + 1, updatedAt = NOW()
      WHERE publicToken = ${token}
        AND (downloadLimit IS NULL OR downloadCount < downloadLimit)
    `
    return { claimed: Number(updated) > 0 }
  } catch (error) {
    console.error(shareFailureLog("compteur document", error))
    return { claimed: false, unavailable: true }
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
  } catch (error) {
    console.error(shareFailureLog("lecture documents", error))
    return { error: "Erreur lors de la récupération des partages" }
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
  } catch (error) {
    console.error(shareFailureLog("modification document", error))
    return { error: "Erreur lors de la mise à jour du partage" }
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
  } catch (error) {
    console.error(shareFailureLog("suppression document", error))
    return { error: "Erreur lors de la suppression du partage" }
  }
}



