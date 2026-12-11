"use server"

import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { blobAccessForVisibility, PRIVATE_BLOB_UNAVAILABLE_MESSAGE } from "@/lib/blob-access"
import { readStoredBlobAsBlob } from "@/lib/private-blob"
import { prisma } from "@/lib/prisma"
import { queueSync } from "@/lib/sync-queue"
import { checkFolderAccess } from "./folder-permissions"
import { DocumentType, BusinessUnit, DocumentVisibility } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { rejectUnsafeUpload } from "@/lib/document-file-policy"
import { checkUploadRateLimit } from "@/lib/rate-limit"
import { getFolderBlobPath } from "@/lib/folder-path"
import { DocumentValidationError, DocumentAccessError, DocumentUploadError, getUserFriendlyMessage } from "@/lib/errors"
import { measureExecutionTime, recordFileUpload, recordError } from "@/lib/monitoring"

export async function uploadAmenDocument(formData: FormData) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:documents:create")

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
        blobPathPrefix = await getFolderBlobPath(folderId, BusinessUnit.AMEN)
      } catch (error: any) {
        // Si le dossier n'existe pas ou erreur, utiliser la visibilité du document
        console.warn("Erreur lors de la récupération du chemin du dossier:", error.message)
        blobPathPrefix = documentVisibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
      }
    } else {
      // Pas de dossier, utiliser la visibilité du document avec les racines AMEN
      blobPathPrefix = documentVisibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
    }

    // Vérifier si un document avec le même nom existe déjà dans le dossier
    const existingDocument = await prisma.document.findFirst({
      where: {
        name,
        folderId: folderId || null,
        businessUnit: BusinessUnit.AMEN,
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
        businessUnit: BusinessUnit.AMEN,
        dossierId: dossierId || undefined,
        folderId: folderId || undefined,
        visibility: documentVisibility,
      },
      include: {
        user: true,
        dossier: true,
      },
    })

    // Synchroniser avec Blob Storage de manière asynchrone (non-bloquante)
    queueSync("document", document.id)

    revalidatePath("/admin/amen/documents")
    return { success: true, document }
  } catch (error: any) {
    console.error("Error uploading amen document:", error)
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

export async function getAmenDocuments(filters?: {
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
    await assertPermission(user.id, "amen:documents:read")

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
      businessUnit: BusinessUnit.AMEN,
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
    console.error("Error fetching amen documents:", error)
    return { error: error.message || "Erreur lors de la récupération des documents" }
  }
}

export async function getAmenDocumentById(id: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:documents:read")

    const document = await prisma.document.findUnique({
      where: {
        id,
        businessUnit: BusinessUnit.AMEN,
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
    console.error("Error fetching amen document:", error)
    return { error: error.message || "Erreur lors de la récupération du document" }
  }
}

export async function deleteAmenDocument(id: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:documents:delete")

    const document = await prisma.document.findUnique({
      where: { id },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    if (document.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Ce document n'appartient pas à AMEN" }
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

    revalidatePath("/admin/amen/documents")
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting amen document:", error)
    return { error: error.message || "Erreur lors de la suppression du document" }
  }
}

export async function replaceAmenDocument(documentId: string, newFile: File) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:documents:update")

    const existingDocument = await prisma.document.findUnique({
      where: { id: documentId },
    })

    if (!existingDocument) {
      return { error: "Document introuvable" }
    }

    if (existingDocument.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Ce document n'appartient pas à AMEN" }
    }

    // Vérifier l'accès
    if (existingDocument.visibility === DocumentVisibility.PRIVATE && existingDocument.userId !== user.id) {
      return { error: "Vous n'avez pas accès à ce document" }
    }

    const unsafe = await rejectUnsafeUpload(newFile)
    if (unsafe) return { error: unsafe }

    // Déterminer le chemin Blob Storage avec les racines AMEN
    let blobPathPrefix: string
    if (existingDocument.folderId) {
      try {
        blobPathPrefix = await getFolderBlobPath(existingDocument.folderId, BusinessUnit.AMEN)
      } catch (error: any) {
        // Si erreur, utiliser la visibilité du document
        console.warn("Erreur lors de la récupération du chemin du dossier:", error.message)
        blobPathPrefix = existingDocument.visibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
      }
    } else {
      blobPathPrefix = existingDocument.visibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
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

    revalidatePath("/admin/amen/documents")
    revalidatePath(`/admin/amen/documents/${documentId}`)
    return { success: true, document: updated }
  } catch (error: any) {
    console.error("Error replacing amen document:", error)
    return { error: error.message || "Erreur lors du remplacement du document" }
  }
}

export async function updateAmenDocumentMetadata(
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
    await assertPermission(user.id, "amen:documents:update")

    const document = await prisma.document.findUnique({
      where: { id },
    })

    if (!document) {
      return { error: "Document introuvable" }
    }

    if (document.businessUnit !== BusinessUnit.AMEN) {
      return { error: "Ce document n'appartient pas à AMEN" }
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
            blobPathPrefix = await getFolderBlobPath(document.folderId, BusinessUnit.AMEN)
          } catch (error: any) {
            console.warn("Erreur lors de la récupération du chemin du dossier:", error.message)
            blobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
          }
        } else {
          blobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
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
          } catch (deleteError: any) {
            console.warn(`⚠️  Erreur lors de la suppression de l'ancien fichier:`, deleteError.message)
          }

          revalidatePath("/admin/amen/documents")
          revalidatePath(`/admin/amen/documents/${id}`)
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
            newBlobPathPrefix = await getFolderBlobPath(data.folderId, BusinessUnit.AMEN)
          } catch (error: any) {
            console.warn("Erreur lors de la récupération du chemin du nouveau dossier:", error.message)
            newBlobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
          }
        } else {
          newBlobPathPrefix = document.visibility === DocumentVisibility.PRIVATE ? "AMEN_PRIV" : "AMEN_ENT"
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
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'ancien fichier:`, deleteError.message)
        }

        console.log(`✅ Document déplacé avec succès vers le nouveau dossier`)
        revalidatePath("/admin/amen/documents")
        revalidatePath(`/admin/amen/documents/${id}`)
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

    revalidatePath("/admin/amen/documents")
    revalidatePath(`/admin/amen/documents/${id}`)
    return { success: true, document: updated }
  } catch (error: any) {
    console.error("Error updating amen document:", error)
    return { error: error.message || "Erreur lors de la mise à jour du document" }
  }
}

export async function exportAmenDocuments(filters?: {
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
    await assertPermission(user.id, "amen:documents:read")

    const where: any = {
      businessUnit: BusinessUnit.AMEN,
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
      filename: `documents-amen-${new Date().toISOString().split("T")[0]}.csv`,
    }
  } catch (error: any) {
    console.error("Error exporting amen documents:", error)
    return { error: error.message || "Erreur lors de l'export des documents" }
  }
}
