"use server"

import { auth } from "@/lib/auth"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { blobAccessForVisibility, PRIVATE_BLOB_UNAVAILABLE_MESSAGE } from "@/lib/blob-access"
import { readStoredBlobAsBlob } from "@/lib/private-blob"
import { rejectUnsafeUpload } from "@/lib/document-file-policy"
import { prisma } from "@/lib/prisma"
import { queueSync } from "@/lib/sync-queue"
import { checkFolderAccess } from "./folder-permissions"
import { DocumentType, BusinessUnit, DocumentVisibility } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { getSessionUser, assertPermission, can } from "@/lib/rbac"
import { checkUploadRateLimit } from "@/lib/rate-limit"
import { getFolderBlobPath } from "@/lib/folder-path"
import { DocumentValidationError, DocumentAccessError, DocumentUploadError, getUserFriendlyMessage } from "@/lib/errors"
import { measureExecutionTime, recordFileUpload, recordError } from "@/lib/monitoring"
import { syncDocumentToBlob } from "@/lib/sync-bdd-to-blob"

export async function uploadDocument(formData: FormData) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { error: "Non authentifié" }
    }
    const allowed = await can(session.user.id, "amen:documents:create")
    if (!allowed) {
      return { error: "Non autorisé" }
    }

    const rateLimit = checkUploadRateLimit(session.user.id)
    if (!rateLimit.allowed) {
      return { error: rateLimit.error || "Limite de taux atteinte. Veuillez réessayer plus tard." }
    }

    const file = formData.get("file") as File
    const type = formData.get("type") as string
    const name = formData.get("name") as string

    if (!file || !type || !name) {
      return { error: "Données manquantes" }
    }

    const unsafe = await rejectUnsafeUpload(file)
    if (unsafe) return { error: unsafe }

    // Document PRIVATE : store Blob privé obligatoire (pas de fallback public).
    const blob = await uploadToBlob(file.name, file, {
      access: blobAccessForVisibility("PRIVATE"),
      pathPrefix: "AMEN_PRIV",
    })

    const document = await prisma.document.create({
      data: {
        type: type as DocumentType,
        name,
        url: blob.url,
        size: file.size,
        mimeType: file.type,
        userId: session.user.id,
        businessUnit: "AMEN",
        visibility: DocumentVisibility.PRIVATE,
      },
    })

    revalidatePath("/(amen)/dashboard")
    const { url, ...withoutUrl } = document
    void url
    return { success: true, document: withoutUrl }
  } catch (error) {
    console.error("Error uploading document:", error)
    const message = error instanceof Error ? error.message : ""
    if (message.includes("Stockage Blob privé non configuré") || message === PRIVATE_BLOB_UNAVAILABLE_MESSAGE) {
      return { error: PRIVATE_BLOB_UNAVAILABLE_MESSAGE }
    }
    return { error: "Erreur lors de l'upload du document" }
  }
}

export async function uploadTradingDocument(formData: FormData) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:create")

    // Vérifier le rate limiting
    const rateLimit = checkUploadRateLimit(user.id)
    if (!rateLimit.allowed) {
      return { error: rateLimit.error || "Limite de taux atteinte. Veuillez réessayer plus tard." }
    }

    const file = formData.get("file") as File
    const type = formData.get("type") as string
    const name = formData.get("name") as string
    const dossierId = formData.get("dossierId") as string | null
    const folderId = formData.get("folderId") as string | null
    const visibility = (formData.get("visibility") as string) || "COMPANY"

    if (!file || !type || !name) {
      return { error: "Données manquantes" }
    }

    const unsafe = await rejectUnsafeUpload(file)
    if (unsafe) return { error: unsafe }

    // Validation visibilité
    const documentVisibility = visibility === "PRIVATE" ? DocumentVisibility.PRIVATE : DocumentVisibility.COMPANY

    // Déterminer le chemin complet dans Blob Storage
    // Si le document est dans un dossier, utiliser le chemin complet de l'arborescence
    let blobPathPrefix: string
    if (folderId) {
      try {
        blobPathPrefix = await getFolderBlobPath(folderId)
      } catch (error: any) {
        // Si le dossier n'existe pas ou erreur, utiliser la visibilité du document
        console.warn("Erreur lors de la récupération du chemin du dossier:", error.message)
        blobPathPrefix = documentVisibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
      }
    } else {
      // Pas de dossier, utiliser la visibilité du document avec les racines TRADING
      blobPathPrefix = documentVisibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
    }

    // Vérifier si un document avec le même nom existe déjà dans le dossier
    const existingDocument = await prisma.document.findFirst({
      where: {
        name,
        folderId: folderId || null,
        businessUnit: BusinessUnit.TRADING,
        visibility: documentVisibility,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    // Si un document existe, retourner un conflit
    if (existingDocument) {
      return {
        conflict: true,
        existingDocument: {
          id: existingDocument.id,
          name: existingDocument.name,
          size: existingDocument.size,
          createdAt: existingDocument.createdAt.toISOString(),
          user: existingDocument.user,
        },
      }
    }

    // PRIVATE → Blob private ; COMPANY → public (sauf store entièrement privé)
    const blob = await measureExecutionTime(
      "document.upload",
      () => uploadToBlob(file.name, file, {
        access: blobAccessForVisibility(documentVisibility),
        pathPrefix: blobPathPrefix,
      }),
      { visibility: documentVisibility, folderId: folderId || "none" }
    )
    
    // Enregistrer la métrique de taille de fichier
    recordFileUpload(file.size, file.type)

    // Save to database
    const document = await prisma.document.create({
      data: {
        type: type as DocumentType,
        name,
        url: blob.url,
        size: file.size,
        mimeType: file.type,
        userId: user.id,
        businessUnit: BusinessUnit.TRADING,
        dossierId: dossierId || undefined,
        folderId: folderId || undefined,
        visibility: documentVisibility,
      },
      include: {
        user: true,
        dossier: true,
      },
    })

    // Synchroniser avec Blob Storage
      // Synchroniser avec Blob Storage de manière asynchrone (non-bloquante)
      queueSync("document", document.id)

    revalidatePath("/admin/trading/documents")
    return { success: true, document }
  } catch (error: any) {
    console.error("Error uploading trading document:", error)
    // Enregistrer l'erreur pour monitoring
    recordError("document.upload", error.constructor.name, {
      message: error.message?.substring(0, 100) || "unknown",
    })
    // Si c'est une erreur personnalisée, retourner le message utilisateur
    if (error instanceof DocumentValidationError || error instanceof DocumentUploadError || error instanceof DocumentAccessError) {
      return { error: error.userMessage }
    }
    const message = typeof error?.message === "string" ? error.message : ""
    if (message.includes("Stockage Blob privé non configuré") || message === PRIVATE_BLOB_UNAVAILABLE_MESSAGE) {
      return { error: PRIVATE_BLOB_UNAVAILABLE_MESSAGE }
    }
    return { error: getUserFriendlyMessage(error) }
  }
}

export async function getDocuments(filters?: {
  page?: number
  limit?: number
  type?: DocumentType
  search?: string
  dossierId?: string | null
  folderId?: string | null
  userId?: string
  dateFrom?: Date
  dateTo?: Date
  visibility?: DocumentVisibility
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const page = filters?.page || 1
    const limit = filters?.limit || 20
    const skip = (page - 1) * limit

    // Construire la condition de visibilité
    const visibilityCondition: any = {
      OR: [
        { visibility: DocumentVisibility.COMPANY },
        {
          visibility: DocumentVisibility.PRIVATE,
          userId: user.id, // Seulement les documents privés du propriétaire
        },
      ],
    }

    // Si on filtre par visibilité spécifique
    if (filters?.visibility) {
      if (filters.visibility === DocumentVisibility.PRIVATE) {
        visibilityCondition.OR = [
          {
            visibility: DocumentVisibility.PRIVATE,
            userId: user.id,
          },
        ]
      } else {
        visibilityCondition.OR = [{ visibility: DocumentVisibility.COMPANY }]
      }
    }

    const where: any = {
      businessUnit: BusinessUnit.TRADING,
      ...visibilityCondition,
    }

    if (filters?.type) {
      where.type = filters.type
    }

    if (filters?.dossierId !== undefined) {
      if (filters.dossierId === null) {
        where.dossierId = null
      } else {
        where.dossierId = filters.dossierId
      }
    }

    if (filters?.folderId !== undefined) {
      if (filters.folderId === null) {
        where.folderId = null
      } else {
        where.folderId = filters.folderId
      }
    }

    if (filters?.userId) {
      where.userId = filters.userId
    }

    if (filters?.dateFrom || filters?.dateTo) {
      where.createdAt = {}
      if (filters.dateFrom) {
        where.createdAt.gte = filters.dateFrom
      }
      if (filters.dateTo) {
        where.createdAt.lte = filters.dateTo
      }
    }

    if (filters?.search) {
      // Combiner la recherche avec la condition de visibilité
      where.AND = [
        visibilityCondition,
        {
          OR: [
            { name: { contains: filters.search, mode: "insensitive" } },
            { user: { email: { contains: filters.search, mode: "insensitive" } } },
            { user: { name: { contains: filters.search, mode: "insensitive" } } },
            { dossier: { id: { contains: filters.search, mode: "insensitive" } } },
          ],
        },
      ]
      // Supprimer OR du niveau supérieur car on utilise AND maintenant
      delete where.OR
    }

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          dossier: {
            select: {
              id: true,
            },
          },
          folder: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.document.count({ where }),
    ])

    return {
      success: true,
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  } catch (error: any) {
    console.error("Error fetching documents:", error)
    return { error: error.message || "Erreur lors de la récupération des documents" }
  }
}

export async function getDocumentById(id: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const document = await prisma.document.findUnique({
      where: {
        id,
        businessUnit: BusinessUnit.TRADING,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        dossier: {
          select: {
            id: true,
          },
        },
      },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    // Vérification de sécurité : si document privé, seul le propriétaire peut y accéder
    if (document.visibility === DocumentVisibility.PRIVATE && document.userId !== user.id) {
      return { error: "Accès refusé : ce document est privé" }
    }

    return { success: true, document }
  } catch (error: any) {
    console.error("Error fetching document:", error)
    return { error: error.message || "Erreur lors de la récupération du document" }
  }
}

export async function deleteTradingDocument(id: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:delete")

    const document = await prisma.document.findUnique({
      where: { id },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    if (document.businessUnit !== BusinessUnit.TRADING) {
      return { error: "Ce document n'appartient pas à Trading" }
    }

    // Vérification de sécurité : seul le propriétaire peut supprimer un document privé
    // Pour les documents COMPANY, vérifier les permissions
    if (document.visibility === DocumentVisibility.PRIVATE && document.userId !== user.id) {
      return { error: "Accès refusé : vous n'êtes pas le propriétaire de ce document" }
    }

    // Supprimer le fichier du Blob Storage
    try {
      await deleteFromBlob(document.url)
    } catch (error: any) {
      // Logger l'erreur mais continuer avec la suppression en BDD
      console.warn("⚠️  Erreur lors de la suppression du fichier Blob:", error.message)
    }

    // Supprimer le document de la base de données
    await prisma.document.delete({
      where: { id },
    })

    revalidatePath("/admin/trading/documents")
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting document:", error)
    return { error: error.message || "Erreur lors de la suppression du document" }
  }
}

/**
 * Remplace un document existant par un nouveau fichier
 * Conserve les métadonnées (createdAt, etc.) mais met à jour updatedAt
 */
export async function replaceDocument(documentId: string, newFile: File) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:update")

    const existingDocument = await prisma.document.findUnique({
      where: { id: documentId },
    })

    if (!existingDocument) {
      return { error: "Document introuvable" }
    }

    // Vérifier l'accès
    if (existingDocument.visibility === DocumentVisibility.PRIVATE && existingDocument.userId !== user.id) {
      return { error: "Vous n'avez pas accès à ce document" }
    }

    const unsafe = await rejectUnsafeUpload(newFile)
    if (unsafe) return { error: unsafe }

    // Déterminer le chemin Blob Storage avec les racines TRADING
    let blobPathPrefix: string
    if (existingDocument.folderId) {
      try {
        blobPathPrefix = await getFolderBlobPath(existingDocument.folderId)
      } catch (error: any) {
        // Si erreur, utiliser la visibilité du document
        console.warn("Erreur lors de la récupération du chemin du dossier:", error.message)
        blobPathPrefix = existingDocument.visibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
      }
    } else {
      blobPathPrefix = existingDocument.visibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
    }

    // Upload le nouveau fichier (même mode d'accès que la visibilité du document)
    const blob = await uploadToBlob(newFile.name, newFile, {
      access: blobAccessForVisibility(existingDocument.visibility),
      pathPrefix: blobPathPrefix,
    })

    // Mettre à jour le document (conserve createdAt, met à jour updatedAt)
    const updated = await prisma.document.update({
      where: { id: documentId },
      data: {
        url: blob.url,
        size: newFile.size,
        mimeType: newFile.type,
        // updatedAt est automatiquement mis à jour par Prisma
      },
      include: {
        user: true,
        dossier: true,
      },
    })

    // Synchroniser avec Blob Storage de manière asynchrone (non-bloquante)
    queueSync("document", documentId)

    revalidatePath("/admin/trading/documents")
    revalidatePath(`/admin/trading/documents/${documentId}`)
    return { success: true, document: updated }
  } catch (error: any) {
    console.error("Error replacing document:", error)
    return { error: error.message || "Erreur lors du remplacement du document" }
  }
}

export async function updateDocumentMetadata(
  id: string,
  data: {
    name?: string
    type?: DocumentType
    dossierId?: string | null
    visibility?: DocumentVisibility
    folderId?: string | null
  }
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:update")

    const document = await prisma.document.findUnique({
      where: { id },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    if (document.businessUnit !== BusinessUnit.TRADING) {
      return { error: "Ce document n'appartient pas à Trading" }
    }

    // Vérification de sécurité : seul le propriétaire peut modifier un document privé
    if (document.visibility === DocumentVisibility.PRIVATE && document.userId !== user.id) {
      return { error: "Accès refusé : vous n'êtes pas le propriétaire de ce document" }
    }

    // Stocker l'ancien nom et l'ancien URL pour le déplacement si le nom change
    const oldName = document.name
    const oldUrl = document.url
    const oldFolderId = document.folderId
    const nameChanged = data.name && data.name.trim() !== oldName
    const folderChanged = data.folderId !== undefined && data.folderId !== oldFolderId

    // Si le nom change, on doit déplacer le fichier dans Blob Storage
    if (nameChanged) {
      console.log(`🔄 Renommage du document: "${oldName}" → "${data.name}"`)
      
      try {
        // Obtenir le chemin Blob du dossier (ou racine)
        let blobPathPrefix: string
        if (document.folderId) {
          try {
            blobPathPrefix = await getFolderBlobPath(document.folderId)
          } catch (error: any) {
            console.warn("Erreur lors de la récupération du chemin du dossier:", error.message)
            blobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
          }
        } else {
          blobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
        }

        // Extraire l'extension du nom original
        const oldExtension = oldName.split('.').pop() || ''
        const newNameWithExtension = data.name!.includes('.') 
          ? data.name!.trim() 
          : `${data.name!.trim()}.${oldExtension}`

        // Télécharger via helper (SDK auth si Blob privé ; fetch si encore public)
        console.log(`   Téléchargement depuis: ${oldUrl}`)
        const fileBlob = await readStoredBlobAsBlob(oldUrl)
        if (!fileBlob) {
          console.warn(`⚠️  Impossible de télécharger le fichier depuis ${oldUrl}`)
          // Continuer sans déplacer le fichier
        } else {
          // Uploader au nouveau chemin avec le nouveau nom
          console.log(`   Upload vers: ${blobPathPrefix}/${newNameWithExtension}`)
          const newBlob = await uploadToBlob(newNameWithExtension, fileBlob, {
            access: blobAccessForVisibility(document.visibility),
            pathPrefix: blobPathPrefix,
            addRandomSuffix: false, // Conserver le nom exact
          })

          // Mettre à jour l'URL dans la BDD
          const updated = await prisma.document.update({
            where: { id },
            data: {
              name: newNameWithExtension,
              url: newBlob.url,
              ...(data.type && { type: data.type }),
              ...(data.dossierId !== undefined && { dossierId: data.dossierId || null }),
              ...(data.visibility && { visibility: data.visibility }),
            },
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  name: true,
                },
              },
              dossier: {
                select: {
                  id: true,
                },
              },
            },
          })

          // Supprimer l'ancien fichier
          console.log(`   Suppression de l'ancien fichier: ${oldUrl}`)
          try {
            await deleteFromBlob(oldUrl)
            console.log(`✓ Suppression effectuée via deleteFromBlob`)
            
            // Attendre un peu pour que la suppression soit propagée
            await new Promise(resolve => setTimeout(resolve, 1000))
            
            // Vérifier que l'ancien fichier a bien été supprimé
            try {
              const { list, del } = await import("@vercel/blob")
              const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
              
              if (token) {
                // Extraire le pathname de l'ancienne URL
                const urlObj = new URL(oldUrl)
                const oldPathname = urlObj.pathname.substring(1) // Enlever le slash initial
                
                // Extraire le préfixe du chemin (dossier parent)
                const pathParts = oldPathname.split('/')
                const fileName = pathParts.pop() || ''
                const folderPrefix = pathParts.join('/')
                
                console.log(`   Vérification de la suppression: ${oldPathname}`)
                console.log(`   Préfixe du dossier: ${folderPrefix}`)
                
                // Lister tous les fichiers avec le préfixe du dossier
                const { blobs } = await list({
                  prefix: folderPrefix,
                  token,
                })
                
                // Chercher si l'ancien fichier existe encore
                const oldFileStillExists = blobs.find(blob => blob.pathname === oldPathname)
                
                if (oldFileStillExists) {
                  console.error(`❌ L'ancien fichier existe toujours après suppression!`)
                  console.error(`   Pathname: ${oldFileStillExists.pathname}`)
                  console.error(`   URL: ${oldFileStillExists.url}`)
                  
                  // Essayer une dernière fois avec le SDK
                  try {
                    await del([oldFileStillExists.url], { token })
                    console.log(`✓ Suppression finale effectuée via SDK`)
                    
                    // Vérifier une dernière fois
                    await new Promise(resolve => setTimeout(resolve, 500))
                    const { blobs: finalCheck } = await list({
                      prefix: folderPrefix,
                      token,
                    })
                    
                    const stillExists = finalCheck.find(blob => blob.pathname === oldPathname)
                    if (stillExists) {
                      console.error(`❌ Le fichier existe toujours après la suppression finale`)
                    } else {
                      console.log(`✓ Vérification finale: l'ancien fichier a bien été supprimé`)
                    }
                  } catch (finalError: any) {
                    console.error(`❌ Échec de la suppression finale:`, finalError.message)
                  }
                } else {
                  console.log(`✓ Vérification: l'ancien fichier a bien été supprimé`)
                }
              }
            } catch (verifyError: any) {
              console.warn(`⚠️  Erreur lors de la vérification (non bloquant):`, verifyError.message)
            }
          } catch (deleteError: any) {
            console.warn(`⚠️  Erreur lors de la suppression de l'ancien fichier:`, deleteError.message)
            
            // Essayer une dernière fois avec le SDK directement
            try {
              const { list, del } = await import("@vercel/blob")
              const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
              
              if (token) {
                const urlObj = new URL(oldUrl)
                const oldPathname = urlObj.pathname.substring(1)
                
                // Chercher le fichier dans Blob
                const pathParts = oldPathname.split('/')
                const folderPrefix = pathParts.slice(0, -1).join('/')
                
                const { blobs } = await list({
                  prefix: folderPrefix,
                  token,
                })
                
                const oldFile = blobs.find(blob => blob.pathname === oldPathname)
                if (oldFile) {
                  await del([oldFile.url], { token })
                  console.log(`✓ Suppression effectuée en dernier recours via SDK`)
                }
              }
            } catch (lastResortError: any) {
              console.error(`❌ Échec de la suppression en dernier recours:`, lastResortError.message)
            }
          }

          revalidatePath("/admin/trading/documents")
          revalidatePath(`/admin/trading/documents/${id}`)
          return { success: true, document: updated }
        }
      } catch (moveError: any) {
        console.error(`❌ Erreur lors du déplacement du fichier:`, moveError.message)
        // Continuer avec la mise à jour du nom seulement en BDD
      }
    }

    // Si le dossier change (mais pas le nom), déplacer le fichier dans Blob Storage
    if (folderChanged && !nameChanged) {
      console.log(`🔄 Déplacement du document vers un nouveau dossier: folderId ${document.folderId} → ${data.folderId}`)
      
      try {
        // Obtenir le nouveau chemin Blob du dossier de destination
        let newBlobPathPrefix: string
        if (data.folderId) {
          try {
            newBlobPathPrefix = await getFolderBlobPath(data.folderId)
          } catch (error: any) {
            console.warn("Erreur lors de la récupération du chemin du nouveau dossier:", error.message)
            newBlobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
          }
        } else {
          newBlobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "TRADING_PRIV" : "TRADING_ENT"
        }

        // Télécharger via helper (SDK auth si Blob privé ; fetch si encore public)
        console.log(`   Téléchargement depuis: ${oldUrl}`)
        const fileBlob = await readStoredBlobAsBlob(oldUrl)
        if (!fileBlob) {
          console.warn(`⚠️  Impossible de télécharger le fichier depuis ${oldUrl}`)
          throw new Error("Impossible de télécharger le fichier source")
        }

        const filename = oldName

        // Uploader au nouveau chemin
        console.log(`   Upload vers: ${newBlobPathPrefix}/${filename}`)
        const newBlob = await uploadToBlob(filename, fileBlob, {
          access: blobAccessForVisibility(document.visibility),
          pathPrefix: newBlobPathPrefix,
          addRandomSuffix: false, // Conserver le nom exact
        })

        // Mettre à jour l'URL et le folderId dans la BDD
        const updated = await prisma.document.update({
          where: { id },
          data: {
            url: newBlob.url,
            folderId: data.folderId,
            ...(data.name && { name: data.name }),
            ...(data.type && { type: data.type }),
            ...(data.dossierId !== undefined && { dossierId: data.dossierId || null }),
            ...(data.visibility && { visibility: data.visibility }),
          },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
            dossier: {
              select: {
                id: true,
              },
            },
          },
        })

        // Supprimer l'ancien fichier
        console.log(`   Suppression de l'ancien fichier: ${oldUrl}`)
        try {
          await deleteFromBlob(oldUrl)
          console.log(`✓ Suppression effectuée via deleteFromBlob`)
          
          // Attendre un peu pour que la suppression soit propagée
          await new Promise(resolve => setTimeout(resolve, 1000))
          
          // Vérifier que l'ancien fichier a bien été supprimé
          try {
            const { list, del } = await import("@vercel/blob")
            const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
            
            if (token) {
              // Extraire le pathname de l'ancienne URL
              const urlObj = new URL(oldUrl)
              const oldPathname = urlObj.pathname.substring(1) // Enlever le slash initial
              
              // Extraire le préfixe du chemin (dossier parent)
              const pathParts = oldPathname.split('/')
              const fileName = pathParts.pop() || ''
              const folderPrefix = pathParts.join('/')
              
              console.log(`   Vérification de la suppression: ${oldPathname}`)
              console.log(`   Préfixe du dossier: ${folderPrefix}`)
              
              // Lister tous les fichiers avec le préfixe du dossier
              const { blobs } = await list({
                prefix: folderPrefix,
                token,
              })
              
              // Chercher si l'ancien fichier existe encore
              const oldFileStillExists = blobs.find(blob => blob.pathname === oldPathname)
              
              if (oldFileStillExists) {
                console.error(`❌ L'ancien fichier existe toujours après suppression!`)
                console.error(`   Pathname: ${oldFileStillExists.pathname}`)
                console.error(`   URL: ${oldFileStillExists.url}`)
                
                // Essayer une dernière fois avec le SDK
                try {
                  await del([oldFileStillExists.url], { token })
                  console.log(`✓ Suppression finale effectuée via SDK`)
                  
                  // Vérifier une dernière fois
                  await new Promise(resolve => setTimeout(resolve, 500))
                  const { blobs: finalCheck } = await list({
                    prefix: folderPrefix,
                    token,
                  })
                  
                  const stillExists = finalCheck.find(blob => blob.pathname === oldPathname)
                  if (stillExists) {
                    console.error(`❌ Le fichier existe toujours après la suppression finale`)
                  } else {
                    console.log(`✓ Vérification finale: l'ancien fichier a bien été supprimé`)
                  }
                } catch (finalError: any) {
                  console.error(`❌ Échec de la suppression finale:`, finalError.message)
                }
              } else {
                console.log(`✓ Vérification: l'ancien fichier a bien été supprimé`)
              }
            }
          } catch (verifyError: any) {
            console.warn(`⚠️  Erreur lors de la vérification (non bloquant):`, verifyError.message)
          }
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'ancien fichier:`, deleteError.message)
          
          // Essayer une dernière fois avec le SDK directement
          try {
            const { list, del } = await import("@vercel/blob")
            const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
            
            if (token) {
              const urlObj = new URL(oldUrl)
              const oldPathname = urlObj.pathname.substring(1)
              
              // Chercher le fichier dans Blob
              const pathParts = oldPathname.split('/')
              const folderPrefix = pathParts.slice(0, -1).join('/')
              
              const { blobs } = await list({
                prefix: folderPrefix,
                token,
              })
              
              const oldFile = blobs.find(blob => blob.pathname === oldPathname)
              if (oldFile) {
                await del([oldFile.url], { token })
                console.log(`✓ Suppression effectuée en dernier recours via SDK`)
              }
            }
          } catch (lastResortError: any) {
            console.error(`❌ Échec de la suppression en dernier recours:`, lastResortError.message)
          }
        }

        console.log(`✅ Document déplacé avec succès vers le nouveau dossier`)
        revalidatePath("/admin/trading/documents")
        revalidatePath(`/admin/trading/documents/${id}`)
        return { success: true, document: updated }
      } catch (error: any) {
        console.error(`❌ Erreur lors du déplacement du document:`, error.message)
        // Continuer avec la mise à jour du folderId seulement en BDD
      }
    }

    // Si le nom n'a pas changé et le dossier n'a pas changé, ou si le déplacement a échoué, mettre à jour seulement les métadonnées
    const updated = await prisma.document.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.type && { type: data.type }),
        ...(data.dossierId !== undefined && { dossierId: data.dossierId || null }),
        ...(data.visibility && { visibility: data.visibility }),
        ...(data.folderId !== undefined && { folderId: data.folderId }),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        dossier: {
          select: {
            id: true,
          },
        },
      },
    })

    revalidatePath("/admin/trading/documents")
    revalidatePath(`/admin/trading/documents/${id}`)
    return { success: true, document: updated }
  } catch (error: any) {
    console.error("Error updating document:", error)
    return { error: error.message || "Erreur lors de la mise à jour du document" }
  }
}

export async function exportDocuments(filters?: {
  type?: DocumentType
  search?: string
  dossierId?: string | null
  userId?: string
  dateFrom?: Date
  dateTo?: Date
  visibility?: DocumentVisibility
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    const where: any = {
      businessUnit: BusinessUnit.TRADING,
      // Filtre de visibilité : si PRIVATE, seulement les documents du propriétaire
      OR: [
        { visibility: DocumentVisibility.COMPANY },
        {
          visibility: DocumentVisibility.PRIVATE,
          userId: user.id,
        },
      ],
    }

    if (filters?.type) {
      where.type = filters.type
    }

    if (filters?.dossierId !== undefined) {
      if (filters.dossierId === null) {
        where.dossierId = null
      } else {
        where.dossierId = filters.dossierId
      }
    }

    if (filters?.userId) {
      where.userId = filters.userId
    }

    if (filters?.dateFrom || filters?.dateTo) {
      where.createdAt = {}
      if (filters.dateFrom) {
        where.createdAt.gte = filters.dateFrom
      }
      if (filters.dateTo) {
        where.createdAt.lte = filters.dateTo
      }
    }

    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: "insensitive" } },
        { user: { email: { contains: filters.search, mode: "insensitive" } } },
        { user: { name: { contains: filters.search, mode: "insensitive" } } },
        { dossier: { id: { contains: filters.search, mode: "insensitive" } } },
      ]
    }

    const documents = await prisma.document.findMany({
      where,
      include: {
        user: {
          select: {
            email: true,
            name: true,
          },
        },
        dossier: {
          select: {
            id: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    // Générer CSV
    const headers = ["Nom", "Type", "Taille (MB)", "Client", "Dossier", "Visibilité", "Date de création", "URL"]
    const rows = documents.map((doc) => [
      doc.name,
      doc.type,
      doc.size ? (doc.size / (1024 * 1024)).toFixed(2) : "",
      doc.user?.name || doc.user?.email || "",
      doc.dossier?.id || "",
      doc.visibility === DocumentVisibility.PRIVATE ? "Privé" : "Entreprise",
      new Date(doc.createdAt).toLocaleDateString("fr-FR"),
      doc.url,
    ])

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
    ].join("\n")

    return {
      success: true,
      csv: csvContent,
      filename: `documents-${new Date().toISOString().split("T")[0]}.csv`,
    }
  } catch (error: any) {
    console.error("Error exporting documents:", error)
    return { error: error.message || "Erreur lors de l'export des documents" }
  }
}