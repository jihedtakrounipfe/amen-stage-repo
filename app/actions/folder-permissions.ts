"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { revalidatePath } from "next/cache"
import { BusinessUnit } from "@prisma/client"

interface FolderPermissionData {
  canRead: boolean
  canWrite: boolean
  canDelete: boolean
  canShare: boolean
}

/**
 * Accorde une permission sur un dossier à un utilisateur ou un rôle
 */
export async function grantFolderPermission(
  folderId: string,
  data: {
    userId?: string
    roleId?: string
    permissions: FolderPermissionData
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:update")

    // Vérifier que le dossier existe
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
    })

    if (!folder) {
      return { error: "Dossier introuvable" }
    }

    // Vérifier que l'utilisateur a le droit de gérer les permissions
    if (folder.visibility === "PRIVATE" && folder.userId !== user.id) {
      return { error: "Vous n'avez pas accès à ce dossier" }
    }

    // Vérifier qu'au moins userId ou roleId est fourni
    if (!data.userId && !data.roleId) {
      return { error: "Vous devez spécifier un utilisateur ou un rôle" }
    }

    // Créer ou mettre à jour la permission
    const permission = await prisma.folderPermission.upsert({
      where: {
        folderId_userId_roleId: {
          folderId,
          userId: data.userId || null,
          roleId: data.roleId || null,
        },
      },
      update: {
        canRead: data.permissions.canRead,
        canWrite: data.permissions.canWrite,
        canDelete: data.permissions.canDelete,
        canShare: data.permissions.canShare,
      },
      create: {
        folderId,
        userId: data.userId || null,
        roleId: data.roleId || null,
        canRead: data.permissions.canRead,
        canWrite: data.permissions.canWrite,
        canDelete: data.permissions.canDelete,
        canShare: data.permissions.canShare,
        grantedById: user.id,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        role: {
          select: {
            id: true,
            key: true,
            name: true,
          },
        },
        grantedBy: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    revalidatePath(`/admin/${folder.businessUnit.toLowerCase()}/documents`)
    return { success: true, permission }
  } catch (error: any) {
    console.error("Error granting folder permission:", error)
    return { error: error.message || "Erreur lors de l'attribution de la permission" }
  }
}

/**
 * Révoque une permission sur un dossier
 */
export async function revokeFolderPermission(permissionId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:update")

    const permission = await prisma.folderPermission.findUnique({
      where: { id: permissionId },
      include: {
        folder: true,
      },
    })

    if (!permission) {
      return { error: "Permission introuvable" }
    }

    // Vérifier que l'utilisateur a le droit de gérer les permissions
    if (permission.folder.visibility === "PRIVATE" && permission.folder.userId !== user.id) {
      return { error: "Vous n'avez pas accès à ce dossier" }
    }

    await prisma.folderPermission.delete({
      where: { id: permissionId },
    })

    revalidatePath(`/admin/${permission.folder.businessUnit.toLowerCase()}/documents`)
    return { success: true }
  } catch (error: any) {
    console.error("Error revoking folder permission:", error)
    return { error: error.message || "Erreur lors de la révocation de la permission" }
  }
}

/**
 * Récupère toutes les permissions d'un dossier
 */
export async function getFolderPermissions(folderId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
    })

    if (!folder) {
      return { error: "Dossier introuvable" }
    }

    const permissions = await prisma.folderPermission.findMany({
      where: { folderId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        role: {
          select: {
            id: true,
            key: true,
            name: true,
          },
        },
        grantedBy: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
      orderBy: {
        grantedAt: "desc",
      },
    })

    return { success: true, permissions }
  } catch (error: any) {
    console.error("Error getting folder permissions:", error)
    return { error: error.message || "Erreur lors de la récupération des permissions" }
  }
}

/**
 * Vérifie si un utilisateur a une permission spécifique sur un dossier
 */
export async function checkFolderAccess(
  folderId: string,
  userId: string,
  action: "read" | "write" | "delete" | "share"
): Promise<boolean> {
  try {
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
      include: {
        folderPermissions: {
          where: {
            OR: [
              { userId },
              {
                role: {
                  users: {
                    some: {
                      userId,
                    },
                  },
                },
              },
            ],
          },
        },
      },
    })

    if (!folder) {
      return false
    }

    // Si le dossier est privé, seul le propriétaire a accès
    if (folder.visibility === "PRIVATE") {
      return folder.userId === userId
    }

    // Si le dossier est entreprise, vérifier les permissions
    // Le propriétaire a tous les droits
    if (folder.userId === userId) {
      return true
    }

    // Vérifier les permissions explicites
    for (const permission of folder.folderPermissions) {
      switch (action) {
        case "read":
          if (permission.canRead) return true
          break
        case "write":
          if (permission.canWrite) return true
          break
        case "delete":
          if (permission.canDelete) return true
          break
        case "share":
          if (permission.canShare) return true
          break
      }
    }

    // Par défaut, les dossiers entreprise sont accessibles en lecture
    return action === "read"
  } catch (error: any) {
    console.error("Error checking folder access:", error)
    return false
  }
}


