/**
 * Fonctions utilitaires réutilisables pour le stockage de documents dans le Drive
 * Gère la création automatique d'arborescence, l'upload vers Blob Storage,
 * et la synchronisation avec la base de données
 */

import { prisma } from "@/lib/prisma"
import { getSessionUser } from "@/lib/rbac"
import { BusinessUnit, FolderVisibility, DocumentType, DocumentVisibility } from "@prisma/client"
import { ensureRootFolders } from "@/app/actions/folder"
import { syncFolderToBlob } from "@/lib/sync-bdd-to-blob"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { invalidateFolderPathCache } from "@/lib/folder-path"
import { getFolderBlobPath } from "@/lib/folder-path"
import { blobAccessForVisibility } from "@/lib/blob-access"

/**
 * Assure que le dossier racine "Entreprise" existe pour un business unit donné
 * @param businessUnit Business unit (TRADING ou AMEN)
 * @param visibility Visibilité du dossier (COMPANY pour Entreprise)
 * @returns Le dossier racine "Entreprise"
 */
export async function ensureRootFolder(
  businessUnit: BusinessUnit,
  visibility: FolderVisibility = FolderVisibility.COMPANY
): Promise<any> {
  const rootFolders = await ensureRootFolders(businessUnit)
  return visibility === FolderVisibility.COMPANY
    ? rootFolders.companyFolder
    : rootFolders.privateFolder
}

/**
 * Trouve ou crée une arborescence de dossiers par chemin
 * @param pathParts Tableau de noms de dossiers (ex: ["Factures d'achat", "2024", "01"])
 * @param businessUnit Business unit (TRADING ou AMEN)
 * @param visibility Visibilité des dossiers (COMPANY par défaut)
 * @returns L'ID du dossier final
 */
export async function findOrCreateFolderPath(
  pathParts: string[],
  businessUnit: BusinessUnit = BusinessUnit.TRADING,
  visibility: FolderVisibility = FolderVisibility.COMPANY
): Promise<string> {
  if (pathParts.length === 0) {
    throw new Error("Le chemin ne peut pas être vide")
  }

  // Assurer que le dossier racine existe
  const rootFolder = await ensureRootFolder(businessUnit, visibility)
  let currentParentId = rootFolder.id

  // Créer ou trouver chaque niveau de l'arborescence
  for (const folderName of pathParts) {
    // Vérifier si le dossier existe déjà
    let folder = await prisma.folder.findFirst({
      where: {
        name: folderName,
        parentId: currentParentId,
        businessUnit,
        visibility,
      },
    })

    // Créer le dossier s'il n'existe pas
    if (!folder) {
      const user = await getSessionUser()
      folder = await prisma.folder.create({
        data: {
          name: folderName,
          parentId: currentParentId,
          businessUnit,
          visibility,
          userId: user.id,
        },
      })

      // Synchroniser avec Blob Storage
      try {
        await syncFolderToBlob(folder.id)
        // Invalider le cache pour ce dossier
        invalidateFolderPathCache(folder.id)
      } catch (error: any) {
        console.warn(
          `⚠️  Erreur lors de la synchronisation Blob pour le dossier "${folderName}":`,
          error.message
        )
        // Ne pas bloquer si la sync échoue
      }
    }

    currentParentId = folder.id
  }

  return currentParentId
}

/**
 * Fonction générique réutilisable pour uploader un fichier dans une arborescence de dossiers
 * @param file Fichier à uploader (File ou Blob)
 * @param folderPath Tableau de noms de dossiers (ex: ["Factures d'achat", "2024", "01"])
 * @param documentName Nom du document
 * @param documentType Type de document
 * @param options Options supplémentaires (replaceDocumentId, businessUnit, visibility)
 * @returns Le document créé et son URL
 */
export async function uploadFileToFolderPath(
  file: File | Blob,
  folderPath: string[],
  documentName: string,
  documentType: DocumentType,
  options?: {
    replaceDocumentId?: string // ID du document à remplacer (supprime l'ancien)
    businessUnit?: BusinessUnit
    visibility?: FolderVisibility
  }
): Promise<{ document: any; url: string }> {
  const businessUnit = options?.businessUnit ?? BusinessUnit.TRADING
  const visibility = options?.visibility ?? FolderVisibility.COMPANY

  // Trouver ou créer l'arborescence
  const folderId = await findOrCreateFolderPath(folderPath, businessUnit, visibility)

  // Note: La suppression de l'ancien document est maintenant gérée dans updateExpense
  // pour éviter les problèmes de timing et s'assurer que la suppression se fait avant l'upload

  // Obtenir le chemin Blob pour le dossier
  const blobPathPrefix = await getFolderBlobPath(folderId)

  // Justificatifs / chemins Drive : COMPANY → public ; PRIVATE → store privé (sinon échec clair)
  const blobAccess =
    visibility === FolderVisibility.PRIVATE
      ? blobAccessForVisibility("PRIVATE")
      : blobAccessForVisibility("COMPANY")

  const blob = await uploadToBlob(documentName, file, {
    access: blobAccess,
    pathPrefix: blobPathPrefix,
  })

  // Créer le Document dans la BDD
  const user = await getSessionUser()
  const document = await prisma.document.create({
    data: {
      type: documentType,
      name: documentName,
      url: blob.url,
      size: file instanceof File ? file.size : (file as Blob).size,
      mimeType: file instanceof File ? file.type : "application/octet-stream",
      userId: user.id,
      businessUnit,
      folderId,
      visibility,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      folder: true,
    },
  })

  return { document, url: blob.url }
}

/**
 * Fonction spécialisée pour uploader un justificatif de dépense
 * Construit automatiquement le chemin : ["Factures d'achat", année, mois]
 * Génère le nom : "Justificatif-{expenseNumber}.{extension}"
 * @param file Fichier à uploader
 * @param expenseDate Date de la dépense (pour déterminer année/mois)
 * @param expenseNumber Numéro de la dépense (ex: "EXP-T-2024-0001")
 * @param options Options supplémentaires (replaceDocumentId, businessUnit)
 * @returns Le document créé et son URL
 */
export async function uploadExpenseReceipt(
  file: File | Blob,
  expenseDate: Date,
  expenseNumber: string,
  options?: {
    replaceDocumentId?: string
    businessUnit?: BusinessUnit
  }
): Promise<{ document: any; url: string }> {
  // Construire le chemin : ["Factures d'achat", année, mois]
  const year = expenseDate.getFullYear().toString()
  const month = (expenseDate.getMonth() + 1).toString().padStart(2, "0")
  const folderPath = ["Factures d'achat", year, month]

  // Générer le nom du document
  const fileExtension =
    file instanceof File
      ? file.name.split(".").pop() || "pdf"
      : "pdf"
  const documentName = `Justificatif-${expenseNumber}.${fileExtension}`

  // Uploader le fichier
  return await uploadFileToFolderPath(
    file,
    folderPath,
    documentName,
    DocumentType.OTHER, // Utiliser OTHER pour les justificatifs de dépenses
    {
      replaceDocumentId: options?.replaceDocumentId,
      businessUnit: options?.businessUnit ?? BusinessUnit.TRADING,
      visibility: FolderVisibility.COMPANY,
    }
  )
}
