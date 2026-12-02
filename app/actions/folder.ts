"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit, FolderVisibility } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { createFolderMarker } from "@/lib/vercel-blob"
import { queueSync } from "@/lib/sync-queue"
import { checkFolderAccess } from "./folder-permissions"
import { getFolderBlobPath, invalidateFolderPathCache } from "@/lib/folder-path"
import { syncFolderToBlob } from "@/lib/sync-bdd-to-blob"
import { deleteFolderMarker } from "@/lib/vercel-blob"

// Fonction utilitaire pour convertir récursivement toutes les dates en strings
function convertDatesRecursive(obj: any): any {
  if (!obj) return obj
  if (obj instanceof Date) {
    return obj.toISOString()
  }
  if (Array.isArray(obj)) {
    return obj.map(convertDatesRecursive)
  }
  if (typeof obj === "object") {
    const converted: any = {}
    for (const [key, value] of Object.entries(obj)) {
      if (key === "createdAt" || key === "updatedAt" || key === "readAt" || key === "date" || key.endsWith("Date") || key.endsWith("At")) {
        converted[key] = value instanceof Date ? value.toISOString() : value
      } else {
        converted[key] = convertDatesRecursive(value)
      }
    }
    return converted
  }
  return obj
}

export async function createFolder(data: {
  name: string
  parentId?: string | null
  visibility?: FolderVisibility
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit || BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:documents:create`)

    // Pour les dossiers privés sans parentId, utiliser le dossier utilisateur comme parent
    let actualParentId = data.parentId
    if (data.visibility === FolderVisibility.PRIVATE && !data.parentId) {
      const userFolderId = await getOrCreateUserFolder(bu)
      if (userFolderId) {
        actualParentId = userFolderId
      } else {
        return { error: "Impossible de créer le dossier utilisateur" }
      }
    }

    // Vérifier que le parent existe et appartient au même businessUnit
    if (actualParentId) {
      const parent = await prisma.folder.findUnique({
        where: { id: actualParentId },
      })

      if (!parent) {
        return { error: "Dossier parent introuvable" }
      }

      if (parent.businessUnit !== bu) {
        return { error: "Le dossier parent doit appartenir au même business unit" }
      }

      // Vérifier que l'utilisateur a accès au dossier parent
      if (parent.visibility === FolderVisibility.PRIVATE && parent.userId !== user.id) {
        return { error: "Vous n'avez pas accès à ce dossier parent" }
      }

      // Empêcher qu'un dossier PRIVATE soit enfant d'un dossier COMPANY
      const folderVisibility = data.visibility || FolderVisibility.COMPANY
      if (folderVisibility === FolderVisibility.PRIVATE && parent.visibility === FolderVisibility.COMPANY) {
        return { error: "Un dossier privé ne peut pas être créé dans un dossier entreprise" }
      }

      // Empêcher qu'un dossier COMPANY soit enfant d'un dossier PRIVATE
      if (folderVisibility === FolderVisibility.COMPANY && parent.visibility === FolderVisibility.PRIVATE) {
        return { error: "Un dossier entreprise ne peut pas être créé dans un dossier privé" }
      }
    }

    const folder = await prisma.folder.create({
      data: {
        name: data.name.trim(),
        businessUnit: bu,
        visibility: data.visibility || FolderVisibility.COMPANY,
        parentId: actualParentId || null,
        userId: user.id,
      },
      include: {
        parent: true,
        _count: {
          select: {
            documents: true,
            children: true,
          },
        },
      },
    })

    // Synchroniser avec Blob Storage
    try {
      console.log(`🔄 Synchronisation du dossier "${folder.name}" (${folder.id})`)
      // Synchroniser le dossier créé
      await syncFolderToBlob(folder.id)
      console.log(`✓ Dossier "${folder.name}" synchronisé avec Blob Storage`)

      // Synchroniser récursivement les parents manquants
      let currentParentId = folder.parentId
      while (currentParentId) {
        try {
          await syncFolderToBlob(currentParentId)
          const parent = await prisma.folder.findUnique({
            where: { id: currentParentId },
            select: { parentId: true },
          })
          currentParentId = parent?.parentId || null
        } catch (error: any) {
          console.error(`❌ Erreur lors de la synchronisation du parent ${currentParentId}:`, error.message)
          console.error("Stack trace:", error.stack)
          break // Arrêter si on ne peut pas synchroniser un parent
        }
      }
    } catch (error: any) {
      // Log l'erreur mais ne bloque pas la création du dossier en BDD
      console.error("❌ Erreur lors de la synchronisation Blob pour le dossier:", folder.name, error.message)
      console.error("Stack trace:", error.stack)
      // Note: On ne peut pas utiliser toast dans une server action
      // L'erreur sera gérée côté client si nécessaire
    }

    // Convertir les dates en strings pour la sérialisation
    const folderWithStringDates = convertDatesRecursive(folder)

    revalidatePath(`/admin/${bu.toLowerCase()}/documents`)
    return { success: true, folder: folderWithStringDates }
  } catch (error: any) {
    console.error("Error creating folder:", error)
    return { error: error.message || "Erreur lors de la création du dossier" }
  }
}

export async function updateFolder(folderId: string, data: {
  name?: string
  parentId?: string | null
  visibility?: FolderVisibility
}) {
  try {
    const user = await getSessionUser()

    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
    })

    if (!folder) {
      return { error: "Dossier introuvable" }
    }

    await assertPermission(user.id, `${folder.businessUnit.toLowerCase()}:documents:update`)

    // Vérifier l'accès
    if (folder.visibility === FolderVisibility.PRIVATE && folder.userId !== user.id) {
      return { error: "Vous n'avez pas accès à ce dossier" }
    }

    // Vérifier que le nouveau parent existe et n'est pas un descendant
    if (data.parentId) {
      if (data.parentId === folderId) {
        return { error: "Un dossier ne peut pas être son propre parent" }
      }

      const parent = await prisma.folder.findUnique({
        where: { id: data.parentId },
      })

      if (!parent) {
        return { error: "Dossier parent introuvable" }
      }

      if (parent.businessUnit !== folder.businessUnit) {
        return { error: "Le dossier parent doit appartenir au même business unit" }
      }

      // Vérifier qu'on ne crée pas de boucle (le parent ne doit pas être un descendant)
      const isDescendant = await checkIfDescendant(folderId, data.parentId)
      if (isDescendant) {
        return { error: "Impossible de déplacer un dossier dans un de ses sous-dossiers" }
      }

      // Empêcher qu'un dossier PRIVATE soit déplacé dans un dossier COMPANY
      if (folder.visibility === FolderVisibility.PRIVATE && parent.visibility === FolderVisibility.COMPANY) {
        return { error: "Un dossier privé ne peut pas être déplacé dans un dossier entreprise" }
      }

      // Empêcher qu'un dossier COMPANY soit déplacé dans un dossier PRIVATE
      if (folder.visibility === FolderVisibility.COMPANY && parent.visibility === FolderVisibility.PRIVATE) {
        return { error: "Un dossier entreprise ne peut pas être déplacé dans un dossier privé" }
      }

      // Si on change la visibilité, vérifier la cohérence avec le parent
      if (data.visibility) {
        if (data.visibility === FolderVisibility.PRIVATE && parent.visibility === FolderVisibility.COMPANY) {
          return { error: "Un dossier privé ne peut pas être dans un dossier entreprise" }
        }
        if (data.visibility === FolderVisibility.COMPANY && parent.visibility === FolderVisibility.PRIVATE) {
          return { error: "Un dossier entreprise ne peut pas être dans un dossier privé" }
        }
      }
    }

    // Stocker l'ancien parentId pour la synchronisation
    const oldParentId = folder.parentId
    const oldName = folder.name
    const parentChanged = data.parentId !== undefined && folder.parentId !== data.parentId
    const nameChanged = data.name && data.name.trim() !== folder.name
    const pathWillChange = parentChanged || nameChanged

    console.log(`🔄 Mise à jour du dossier "${oldName}" (${folderId})`)
    console.log(`   - Nom change: ${nameChanged} (ancien: "${oldName}", nouveau: "${data.name?.trim()}")`)
    console.log(`   - Parent change: ${parentChanged} (ancien: ${oldParentId}, nouveau: ${data.parentId})`)
    console.log(`   - Chemin va changer: ${pathWillChange}`)

    // Obtenir l'ancien chemin Blob AVANT la mise à jour (si le chemin va changer)
    // Important : obtenir le chemin AVANT la mise à jour en BDD pour avoir l'ancien nom
    let oldBlobPath: string | null = null
    if (pathWillChange) {
      try {
        // Invalider le cache pour forcer le recalcul avec l'ancien nom
        invalidateFolderPathCache(folderId)
        // Obtenir le chemin avec l'ancien nom (le dossier n'est pas encore mis à jour en BDD)
        oldBlobPath = await getFolderBlobPath(folderId)
        console.log(`📍 Ancien chemin Blob pour "${oldName}": ${oldBlobPath}`)
      } catch (error: any) {
        console.error("❌ Erreur lors de la récupération de l'ancien chemin Blob:", error.message)
        console.error("Stack trace:", error.stack)
      }
    } else {
      console.log(`ℹ️  Le chemin ne change pas, pas de suppression de l'ancien marqueur nécessaire`)
    }

    const updated = await prisma.folder.update({
      where: { id: folderId },
      data: {
        ...(data.name && { name: data.name.trim() }),
        ...(data.parentId !== undefined && { parentId: data.parentId }),
        ...(data.visibility && { visibility: data.visibility }),
      },
      include: {
        parent: true,
        _count: {
          select: {
            documents: true,
            children: true,
          },
        },
      },
    })

    // Invalider le cache du chemin
    invalidateFolderPathCache(folderId)
    if (oldParentId) {
      invalidateFolderPathCache(oldParentId)
    }
    if (updated.parentId) {
      invalidateFolderPathCache(updated.parentId)
    }

    // Synchroniser avec Blob Storage
    try {
      // Si le chemin a changé, déplacer tous les fichiers et supprimer l'ancien marqueur
      console.log(`🔍 Vérification déplacement: pathWillChange=${pathWillChange}, oldBlobPath=${oldBlobPath ? 'défini' : 'null'}`)
      
      if (pathWillChange && oldBlobPath) {
        // Obtenir le nouveau chemin après la mise à jour (le cache a été invalidé)
        const newBlobPath = await getFolderBlobPath(folderId)
        console.log(`📍 Nouveau chemin Blob: ${newBlobPath}`)
        
        console.log(`📦 Déplacement des fichiers du dossier: ${oldBlobPath} → ${newBlobPath}`)
        
        // Récupérer tous les documents du dossier
        const documents = await prisma.document.findMany({
          where: { folderId },
          select: {
            id: true,
            name: true,
            url: true,
          },
        })
        
        console.log(`   ${documents.length} document(s) à déplacer`)
        
        // Fonction récursive pour déplacer tous les enfants (dossiers et fichiers)
        const moveFolderRecursive = async (childFolderId: string, oldParentPath: string, newParentPath: string) => {
          // Obtenir le chemin actuel du sous-dossier
          const oldChildPath = await getFolderBlobPath(childFolderId)
          const childFolder = await prisma.folder.findUnique({
            where: { id: childFolderId },
            select: { name: true },
          })
          
          if (!childFolder) return
          
          // Normaliser le nom du dossier pour le nouveau chemin
          const normalizedName = childFolder.name
            .replace(/[^a-zA-Z0-9\s\-_]/g, "")
            .replace(/\s+/g, "-")
            .toLowerCase()
            .trim()
          
          const newChildPath = `${newParentPath}/${normalizedName}`
          console.log(`   📁 Déplacement du sous-dossier "${childFolder.name}": ${oldChildPath} → ${newChildPath}`)
          
          // Déplacer tous les fichiers du sous-dossier
          const childDocuments = await prisma.document.findMany({
            where: { folderId: childFolderId },
            select: { id: true, name: true, url: true },
          })
          
          for (const doc of childDocuments) {
            try {
              const urlObj = new URL(doc.url)
              const oldPathname = urlObj.pathname.substring(1)
              const filename = oldPathname.split('/').pop() || doc.name
              
              // Télécharger le fichier
              const fileResponse = await fetch(doc.url)
              if (!fileResponse.ok) {
                console.warn(`⚠️  Impossible de télécharger le fichier ${doc.name}`)
                continue
              }
              
              const fileBlob = await fileResponse.blob()
              
              // Uploader au nouveau chemin
              const { uploadToBlob } = await import("@/lib/vercel-blob")
              const newBlob = await uploadToBlob(filename, fileBlob, {
                access: "public",
                pathPrefix: newChildPath,
                addRandomSuffix: false,
              })
              
              // Mettre à jour l'URL dans la BDD
              await prisma.document.update({
                where: { id: doc.id },
                data: { url: newBlob.url },
              })
              
              // Supprimer l'ancien fichier
              const { deleteFromBlob } = await import("@/lib/vercel-blob")
              await deleteFromBlob(doc.url)
              
              console.log(`     ✓ Fichier "${doc.name}" déplacé`)
            } catch (error: any) {
              console.error(`     ❌ Erreur lors du déplacement du fichier "${doc.name}":`, error.message)
            }
          }
          
          // Récupérer tous les sous-dossiers enfants
          const childFolders = await prisma.folder.findMany({
            where: { parentId: childFolderId },
            select: { id: true },
          })
          
          // Déplacer récursivement tous les sous-dossiers
          for (const child of childFolders) {
            await moveFolderRecursive(child.id, oldChildPath, newChildPath)
          }
          
          // Supprimer l'ancien marqueur du sous-dossier
          try {
            const { deleteFolderMarker } = await import("@/lib/vercel-blob")
            await deleteFolderMarker(oldChildPath)
            console.log(`     ✓ Ancien marqueur du sous-dossier supprimé`)
          } catch (error: any) {
            console.warn(`     ⚠️  Erreur lors de la suppression de l'ancien marqueur:`, error.message)
          }
          
          // Invalider le cache et synchroniser le nouveau chemin
          invalidateFolderPathCache(childFolderId)
          await syncFolderToBlob(childFolderId)
        }
        
        // Déplacer chaque fichier direct du dossier
        for (const doc of documents) {
          try {
            // Extraire le nom du fichier de l'URL
            const urlObj = new URL(doc.url)
            const oldPathname = urlObj.pathname.substring(1) // Enlever le slash initial
            const filename = oldPathname.split('/').pop() || doc.name
            
            // Construire le nouveau chemin
            const newPathname = `${newBlobPath}/${filename}`
            
            // Télécharger le fichier depuis l'ancien chemin
            const fileResponse = await fetch(doc.url)
            if (!fileResponse.ok) {
              console.warn(`⚠️  Impossible de télécharger le fichier ${doc.name} depuis ${doc.url}`)
              continue
            }
            
            const fileBlob = await fileResponse.blob()
            
            // Uploader au nouveau chemin
            const { uploadToBlob } = await import("@/lib/vercel-blob")
            const newBlob = await uploadToBlob(filename, fileBlob, {
              access: "public",
              pathPrefix: newBlobPath,
              addRandomSuffix: false, // Conserver le même nom
            })
            
            // Mettre à jour l'URL dans la BDD
            await prisma.document.update({
              where: { id: doc.id },
              data: { url: newBlob.url },
            })
            
            // Supprimer l'ancien fichier
            const { deleteFromBlob } = await import("@/lib/vercel-blob")
            await deleteFromBlob(doc.url)
            
            console.log(`✓ Fichier "${doc.name}" déplacé: ${oldPathname} → ${newPathname}`)
          } catch (error: any) {
            console.error(`❌ Erreur lors du déplacement du fichier "${doc.name}":`, error.message)
            // Continuer avec les autres fichiers même si un échoue
          }
        }
        
        // Déplacer récursivement tous les sous-dossiers
        const childFolders = await prisma.folder.findMany({
          where: { parentId: folderId },
          select: { id: true },
        })
        
        console.log(`   ${childFolders.length} sous-dossier(s) à déplacer récursivement`)
        for (const child of childFolders) {
          await moveFolderRecursive(child.id, oldBlobPath, newBlobPath)
        }
        
      } else if (pathWillChange && !oldBlobPath) {
        console.error(`❌ Impossible de déplacer les fichiers : ancien chemin Blob non disponible`)
        console.error(`   Les fichiers resteront à l'ancien chemin dans Blob`)
      } else {
        console.log(`ℹ️  Le chemin ne change pas, pas de déplacement nécessaire`)
      }

      // Synchroniser le dossier mis à jour (crée le nouveau marqueur au nouveau chemin)
      // IMPORTANT: Créer le nouveau marqueur AVANT de supprimer l'ancien
      await syncFolderToBlob(folderId)
      
      // Supprimer l'ancien marqueur ET tous les fichiers restants APRÈS avoir créé le nouveau
      // Utiliser la même logique simple que deleteFolder qui fonctionne
      if (pathWillChange && oldBlobPath) {
        console.log(`🗑️  Suppression complète de l'ancien dossier Blob: ${oldBlobPath}`)
        
        try {
          // D'abord, supprimer le marqueur
          const { deleteFolderMarker } = await import("@/lib/vercel-blob")
          await deleteFolderMarker(oldBlobPath)
          console.log(`✓ Ancien marqueur supprimé avec succès`)
          
          // Ensuite, vérifier s'il reste d'autres fichiers dans l'ancien dossier et les supprimer
          const { list, del } = await import("@vercel/blob")
          const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
          
          if (token) {
            // Attendre un peu pour que la suppression soit propagée
            await new Promise(resolve => setTimeout(resolve, 1000))
            
            const folderPrefix = oldBlobPath.endsWith('/') ? oldBlobPath : `${oldBlobPath}/`
            console.log(`   Vérification des fichiers restants dans: ${folderPrefix}`)
            
            try {
              const { blobs } = await list({
                prefix: folderPrefix,
                token,
              })
              
              if (blobs.length > 0) {
                console.warn(`⚠️  ${blobs.length} fichier(s) restent encore dans l'ancien dossier`)
                blobs.forEach(blob => console.warn(`     - ${blob.pathname}`))
                
                // Supprimer tous les fichiers restants
                const urlsToDelete = blobs.map(blob => blob.url)
                await del(urlsToDelete, { token })
                console.log(`✓ Tous les fichiers restants supprimés (${urlsToDelete.length} fichier(s))`)
              } else {
                console.log(`✓ Vérification: l'ancien dossier est complètement vide`)
              }
            } catch (listError: any) {
              console.warn(`⚠️  Erreur lors de la vérification (non bloquant):`, listError.message)
            }
          }
        } catch (markerError: any) {
          // Log l'erreur mais ne bloque pas la mise à jour en BDD (comme dans deleteFolder)
          console.warn("⚠️  Erreur lors de la suppression du marqueur Blob:", markerError.message)
        }
      }

      // Si le parent a changé, synchroniser aussi les parents
      if (parentChanged) {
        if (oldParentId) {
          await syncFolderToBlob(oldParentId) // Mettre à jour l'ancien parent
        }
        if (updated.parentId) {
          await syncFolderToBlob(updated.parentId) // Mettre à jour le nouveau parent
        }

        // Resynchroniser récursivement tous les enfants du dossier déplacé
        const children = await prisma.folder.findMany({
          where: { parentId: folderId },
          select: { id: true },
        })

        for (const child of children) {
          invalidateFolderPathCache(child.id)
          await syncFolderToBlob(child.id)
        }
      }
    } catch (error: any) {
      // Log l'erreur mais ne bloque pas la mise à jour en BDD
      console.warn("⚠️  Erreur lors de la synchronisation Blob après mise à jour:", error.message)
    }

    // Convertir les dates en strings pour la sérialisation
    const updatedWithStringDates = convertDatesRecursive(updated)

    revalidatePath(`/admin/${folder.businessUnit.toLowerCase()}/documents`)
    return { success: true, folder: updatedWithStringDates }
  } catch (error: any) {
    console.error("Error updating folder:", error)
    return { error: error.message || "Erreur lors de la mise à jour du dossier" }
  }
}

export async function deleteFolder(folderId: string) {
  try {
    const user = await getSessionUser()

    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
      include: {
        _count: {
          select: {
            documents: true,
            children: true,
          },
        },
      },
    })

    if (!folder) {
      return { error: "Dossier introuvable" }
    }

    await assertPermission(user.id, `${folder.businessUnit.toLowerCase()}:documents:delete`)

    // Vérifier l'accès avec permissions granulaires
    if (folder.visibility === FolderVisibility.PRIVATE && folder.userId !== user.id) {
      return { error: "Vous n'avez pas accès à ce dossier" }
    }

    if (folder.visibility === FolderVisibility.COMPANY) {
      const hasDeleteAccess = await checkFolderAccess(folderId, user.id, "delete")
      if (!hasDeleteAccess) {
        return { error: "Vous n'avez pas la permission de suppression sur ce dossier" }
      }
    }

    // Vérifier qu'il n'y a pas de documents ou de sous-dossiers
    if (folder._count.documents > 0 || folder._count.children > 0) {
      return { error: "Impossible de supprimer un dossier contenant des documents ou des sous-dossiers" }
    }

    // Obtenir le chemin Blob AVANT la suppression (car getFolderBlobPath nécessite le dossier en BDD)
    let blobPath: string | null = null
    try {
      blobPath = await getFolderBlobPath(folderId)
    } catch (error) {
      console.warn("⚠️  Impossible d'obtenir le chemin Blob pour la suppression:", error)
    }

    // Supprimer le dossier en BDD
    await prisma.folder.delete({
      where: { id: folderId },
    })

    // Invalider le cache
    invalidateFolderPathCache(folderId)
    if (folder.parentId) {
      invalidateFolderPathCache(folder.parentId)
    }

    // Supprimer le marqueur Blob
    if (blobPath) {
      try {
        await deleteFolderMarker(blobPath)
      } catch (error: any) {
        // Log l'erreur mais ne bloque pas la suppression en BDD
        console.warn("⚠️  Erreur lors de la suppression du marqueur Blob:", error.message)
      }
    }

    revalidatePath(`/admin/${folder.businessUnit.toLowerCase()}/documents`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting folder:", error)
    return { error: error.message || "Erreur lors de la suppression du dossier" }
  }
}

export async function getFolders(filters?: {
  parentId?: string | null
  businessUnit?: BusinessUnit
  visibility?: FolderVisibility
  includeUserFolder?: boolean // Pour récupérer tous les dossiers privés, y compris le dossier utilisateur
}) {
  try {
    const user = await getSessionUser()
    const bu = filters?.businessUnit || BusinessUnit.TRADING

    // Note: ensureRootFolders n'est plus appelé automatiquement
    // Les dossiers racine TRADING_ENT/ et TRADING_PRIV/ doivent être créés manuellement dans Blob
    // et les dossiers BDD correspondants peuvent être créés/gérés manuellement

    const where: any = {
      businessUnit: bu,
    }

    // Si une visibilité spécifique est demandée, l'utiliser directement
    if (filters?.visibility) {
      if (filters.visibility === FolderVisibility.PRIVATE) {
        // Pour les dossiers privés, utiliser le dossier utilisateur comme racine
        // Si parentId est null et includeUserFolder est false, on cherche les enfants du dossier utilisateur
        if ((filters.parentId === null || filters.parentId === undefined) && !filters.includeUserFolder) {
          // Obtenir ou créer le dossier utilisateur
          const userFolderId = await getOrCreateUserFolder(bu)
          if (userFolderId) {
            where.parentId = userFolderId
          } else {
            // Si on ne peut pas créer le dossier utilisateur, retourner un tableau vide
            return { success: true, folders: [] }
          }
        } else if (filters.parentId !== undefined) {
          // Si un parentId est spécifié, l'utiliser normalement
          where.parentId = filters.parentId
        }
        // Si includeUserFolder est true, ne pas filtrer par parentId pour récupérer tous les dossiers privés
        where.visibility = FolderVisibility.PRIVATE
        where.userId = user.id
      } else {
        where.visibility = filters.visibility
        if (filters?.parentId !== undefined) {
          where.parentId = filters.parentId
        }
      }
    } else {
      // Sinon, récupérer les dossiers COMPANY et les dossiers PRIVATE de l'utilisateur
      where.OR = [
        { visibility: FolderVisibility.COMPANY },
        {
          visibility: FolderVisibility.PRIVATE,
          userId: user.id,
        },
      ]
      if (filters?.parentId !== undefined) {
        where.parentId = filters.parentId
      }
    }

    const folders = await prisma.folder.findMany({
      where,
      include: {
        parent: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        _count: {
          select: {
            documents: true,
            children: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    })

    // Convertir les dates en strings pour la sérialisation
    const foldersWithStringDates = folders.map((folder) => convertDatesRecursive(folder))

    return { success: true, folders: foldersWithStringDates }
  } catch (error: any) {
    console.error("Error getting folders:", error)
    return { error: error.message || "Erreur lors de la récupération des dossiers" }
  }
}

export async function getFolderById(folderId: string) {
  try {
    const user = await getSessionUser()

    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
      include: {
        parent: {
          include: {
            parent: true,
          },
        },
        children: {
          include: {
            _count: {
              select: {
                documents: true,
                children: true,
              },
            },
          },
          orderBy: {
            name: "asc",
          },
        },
        documents: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        _count: {
          select: {
            documents: true,
            children: true,
          },
        },
      },
    })

    if (!folder) {
      return { error: "Dossier introuvable" }
    }

    // Vérifier l'accès
    if (folder.visibility === FolderVisibility.PRIVATE && folder.userId !== user.id) {
      return { error: "FORBIDDEN" }
    }

    // Convertir les dates en strings pour la sérialisation
    const folderWithStringDates = convertDatesRecursive(folder)

    return { success: true, folder: folderWithStringDates }
  } catch (error: any) {
    console.error("Error getting folder:", error)
    return { error: error.message || "Erreur lors de la récupération du dossier" }
  }
}

async function checkIfDescendant(folderId: string, potentialParentId: string): Promise<boolean> {
  let currentId: string | null = potentialParentId
  const visited = new Set<string>()

  while (currentId) {
    if (visited.has(currentId)) {
      break // Éviter les boucles infinies
    }
    visited.add(currentId)

    if (currentId === folderId) {
      return true
    }

    const folder = await prisma.folder.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    })

    if (!folder) {
      break
    }

    currentId = folder.parentId
  }

  return false
}


/**
 * Obtient ou crée le dossier utilisateur pour les dossiers privés
 * Ce dossier est masqué dans l'interface mais sert de racine pour chaque utilisateur
 */
export async function getOrCreateUserFolder(businessUnit: BusinessUnit = BusinessUnit.TRADING): Promise<string | null> {
  try {
    const user = await getSessionUser()
    
    // Vérifier si le dossier "Privé" existe
    let privateFolder = await prisma.folder.findFirst({
      where: {
        name: "Privé",
        visibility: FolderVisibility.PRIVATE,
        parentId: null,
        businessUnit,
      },
    })

    // Créer "Privé" s'il n'existe pas
    if (!privateFolder) {
      privateFolder = await prisma.folder.create({
        data: {
          name: "Privé",
          businessUnit,
          visibility: FolderVisibility.PRIVATE,
          parentId: null,
          userId: user.id,
        },
      })

      // Synchroniser avec Blob Storage immédiatement
      try {
        await syncFolderToBlob(privateFolder.id)
      } catch (error: any) {
        console.warn("⚠️  Erreur lors de la synchronisation Blob pour Privé:", error.message)
      }
    } else {
      // Si le dossier "Privé" existe déjà, vérifier qu'il est synchronisé
      try {
        await syncFolderToBlob(privateFolder.id)
      } catch (error: any) {
        console.warn("⚠️  Erreur lors de la vérification de synchronisation Blob pour Privé:", error.message)
      }
    }

    // Vérifier si l'utilisateur a un sous-dossier dans "Privé"
    let userFolder = await prisma.folder.findFirst({
      where: {
        parentId: privateFolder.id,
        userId: user.id,
        businessUnit,
      },
    })

    // Créer le sous-dossier utilisateur s'il n'existe pas
    if (!userFolder) {
      // Générer un nom de dossier basé sur l'email ou l'ID utilisateur
      const userData = await prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, name: true },
      })

      const folderName = userData?.name || userData?.email?.split("@")[0] || `User-${user.id.slice(0, 8)}`
      const normalizedFolderName = folderName
        .replace(/[^a-zA-Z0-9\s\-_]/g, "")
        .replace(/\s+/g, "-")
        .toLowerCase()
        .trim()

      userFolder = await prisma.folder.create({
        data: {
          name: normalizedFolderName,
          businessUnit,
          visibility: FolderVisibility.PRIVATE,
          parentId: privateFolder.id,
          userId: user.id,
        },
      })

      // Synchroniser avec Blob Storage immédiatement
      try {
        await syncFolderToBlob(userFolder.id)
      } catch (error: any) {
        console.warn("⚠️  Erreur lors de la synchronisation Blob pour le dossier utilisateur:", error.message)
        // Essayer de synchroniser en arrière-plan si la synchronisation immédiate échoue
        queueSync("folder", userFolder.id)
      }
    } else {
      // Si le dossier utilisateur existe déjà, vérifier qu'il est synchronisé avec Blob
      try {
        await syncFolderToBlob(userFolder.id)
      } catch (error: any) {
        console.warn("⚠️  Erreur lors de la vérification de synchronisation Blob pour le dossier utilisateur:", error.message)
      }
    }

    return userFolder.id
  } catch (error: any) {
    console.error("Error getting or creating user folder:", error)
    return null
  }
}

/**
 * Force la synchronisation du dossier utilisateur avec Blob Storage
 * Utile si le dossier existe déjà mais n'a pas été synchronisé
 */
export async function syncUserFolderToBlob(businessUnit: BusinessUnit = BusinessUnit.TRADING): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getSessionUser()
    
    // Trouver le dossier utilisateur
    const privateFolder = await prisma.folder.findFirst({
      where: {
        name: "Privé",
        visibility: FolderVisibility.PRIVATE,
        parentId: null,
        businessUnit,
      },
    })

    if (!privateFolder) {
      return { success: false, error: "Dossier 'Privé' introuvable" }
    }

    const userFolder = await prisma.folder.findFirst({
      where: {
        parentId: privateFolder.id,
        userId: user.id,
        businessUnit,
      },
    })

    if (!userFolder) {
      return { success: false, error: "Dossier utilisateur introuvable" }
    }

    // Synchroniser avec Blob Storage
    try {
      await syncFolderToBlob(userFolder.id)
      return { success: true }
    } catch (error: any) {
      console.error("Erreur lors de la synchronisation du dossier utilisateur:", error)
      return { success: false, error: error.message || "Erreur lors de la synchronisation" }
    }
  } catch (error: any) {
    console.error("Error syncing user folder:", error)
    return { success: false, error: error.message || "Erreur inattendue" }
  }
}

/**
 * Force la synchronisation d'un dossier spécifique avec Blob Storage
 * Utile pour résoudre les problèmes de synchronisation
 */
export async function syncFolderById(folderId: string): Promise<{ success: boolean; error?: string; blobPath?: string }> {
  try {
    const user = await getSessionUser()
    
    // Vérifier que le dossier existe
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
      select: {
        id: true,
        name: true,
        visibility: true,
        parentId: true,
        userId: true,
      },
    })

    if (!folder) {
      return { success: false, error: "Dossier introuvable" }
    }

    // Vérifier l'accès
    if (folder.visibility === FolderVisibility.PRIVATE && folder.userId !== user.id) {
      return { success: false, error: "Vous n'avez pas accès à ce dossier" }
    }

    // Obtenir le chemin Blob
    const blobPath = await getFolderBlobPath(folderId)
    
    // Synchroniser avec Blob Storage
    try {
      await syncFolderToBlob(folderId)
      return { success: true, blobPath }
    } catch (error: any) {
      console.error("Erreur lors de la synchronisation du dossier:", error)
      return { success: false, error: error.message || "Erreur lors de la synchronisation", blobPath }
    }
  } catch (error: any) {
    console.error("Error syncing folder:", error)
    return { success: false, error: error.message || "Erreur inattendue" }
  }
}

/**
 * Synchronise tous les dossiers existants avec Blob Storage
 * Utile pour forcer la synchronisation de tous les dossiers
 */
export async function syncAllFoldersToBlob(businessUnit: BusinessUnit = BusinessUnit.TRADING): Promise<{
  success: boolean
  total: number
  synced: number
  failed: number
  errors: Array<{ folderId: string; name: string; error: string }>
}> {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    // Récupérer tous les dossiers
    const folders = await prisma.folder.findMany({
      where: {
        businessUnit,
      },
      select: {
        id: true,
        name: true,
        visibility: true,
        parentId: true,
        userId: true,
      },
      orderBy: [
        { parentId: "asc" }, // Synchroniser les parents avant les enfants
        { name: "asc" },
      ],
    })

    const total = folders.length
    let synced = 0
    const errors: Array<{ folderId: string; name: string; error: string }> = []

    console.log(`🔄 Début de la synchronisation de ${total} dossiers avec Blob Storage...`)

    for (const folder of folders) {
      try {
        await syncFolderToBlob(folder.id)
        synced++
        console.log(`✓ [${synced}/${total}] Dossier "${folder.name}" synchronisé`)
      } catch (error: any) {
        errors.push({
          folderId: folder.id,
          name: folder.name,
          error: error.message || "Erreur inconnue",
        })
        console.error(`❌ Erreur pour le dossier "${folder.name}" (${folder.id}):`, error.message)
      }
    }

    console.log(`✅ Synchronisation terminée: ${synced}/${total} dossiers synchronisés, ${errors.length} erreurs`)

    return {
      success: errors.length === 0,
      total,
      synced,
      failed: errors.length,
      errors,
    }
  } catch (error: any) {
    console.error("Error syncing all folders:", error)
    return {
      success: false,
      total: 0,
      synced: 0,
      failed: 1,
      errors: [{ folderId: "", name: "", error: error.message || "Erreur inattendue" }],
    }
  }
}

/**
 * Assure que les dossiers racine "Entreprise" et "Privé" existent
 * Crée également un sous-dossier par utilisateur dans "Privé"
 * Cette fonction est appelée de manière lazy (à la première utilisation)
 */
export async function ensureRootFolders(businessUnit: BusinessUnit = BusinessUnit.TRADING): Promise<{
  companyFolder: any
  privateFolder: any
  userFolder: any | null
}> {
  try {
    const user = await getSessionUser()

    // Vérifier si le dossier "Entreprise" existe
    let companyFolder = await prisma.folder.findFirst({
      where: {
        name: "Entreprise",
        visibility: FolderVisibility.COMPANY,
        parentId: null,
        businessUnit,
      },
    })

    // Créer "Entreprise" s'il n'existe pas
    if (!companyFolder) {
      companyFolder = await prisma.folder.create({
        data: {
          name: "Entreprise",
          businessUnit,
          visibility: FolderVisibility.COMPANY,
          parentId: null,
          userId: user.id, // Le créateur initial
        },
        include: {
          _count: {
            select: {
              documents: true,
              children: true,
            },
          },
        },
      })

      // Créer le marqueur dans Blob Storage
      try {
        const rootPrefix = businessUnit === BusinessUnit.AMEN ? "AMEN_ENT" : "TRADING_ENT"
        await createFolderMarker(rootPrefix)
      } catch (error: any) {
        console.warn("⚠️  Impossible de créer le marqueur Blob pour Entreprise:", error.message)
      }
    }

    // Vérifier si le dossier "Privé" existe
    let privateFolder = await prisma.folder.findFirst({
      where: {
        name: "Privé",
        visibility: FolderVisibility.PRIVATE,
        parentId: null,
        businessUnit,
      },
    })

    // Créer "Privé" s'il n'existe pas
    if (!privateFolder) {
      privateFolder = await prisma.folder.create({
        data: {
          name: "Privé",
          businessUnit,
          visibility: FolderVisibility.PRIVATE,
          parentId: null,
          userId: user.id,
        },
        include: {
          _count: {
            select: {
              documents: true,
              children: true,
            },
          },
        },
      })

      // Synchroniser avec Blob Storage
      try {
        await syncFolderToBlob(privateFolder.id)
      } catch (error: any) {
        console.warn("⚠️  Erreur lors de la synchronisation Blob pour Privé:", error.message)
      }
    }

    // Vérifier si l'utilisateur a un sous-dossier dans "Privé"
    let userFolder = await prisma.folder.findFirst({
      where: {
        parentId: privateFolder.id,
        userId: user.id,
        businessUnit,
      },
    })

    // Créer le sous-dossier utilisateur s'il n'existe pas
    if (!userFolder) {
      // Générer un nom de dossier basé sur l'email ou l'ID utilisateur
      const userData = await prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, name: true },
      })

      const folderName = userData?.name || userData?.email?.split("@")[0] || `User-${user.id.slice(0, 8)}`
      const normalizedFolderName = folderName
        .replace(/[^a-zA-Z0-9\s\-_]/g, "")
        .replace(/\s+/g, "-")
        .toLowerCase()
        .trim()

      userFolder = await prisma.folder.create({
        data: {
          name: normalizedFolderName,
          businessUnit,
          visibility: FolderVisibility.PRIVATE,
          parentId: privateFolder.id,
          userId: user.id,
        },
        include: {
          _count: {
            select: {
              documents: true,
              children: true,
            },
          },
        },
      })

      // Synchroniser avec Blob Storage de manière asynchrone
      queueSync("folder", userFolder.id)
    }

    return {
      companyFolder: convertDatesRecursive(companyFolder),
      privateFolder: convertDatesRecursive(privateFolder),
      userFolder: userFolder ? convertDatesRecursive(userFolder) : null,
    }
  } catch (error: any) {
    console.error("Error ensuring root folders:", error)
    throw new Error(error.message || "Erreur lors de la création des dossiers racine")
  }
}

