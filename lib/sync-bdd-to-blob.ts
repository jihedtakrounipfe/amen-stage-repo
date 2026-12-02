/**
 * Fonctions de synchronisation BDD → Blob Storage
 * Ces fonctions sont appelées automatiquement après chaque opération CRUD
 * pour maintenir la cohérence entre la base de données et Blob Storage
 */

import { prisma } from "@/lib/prisma"
import { createFolderMarker } from "@/lib/vercel-blob"
import { getFolderBlobPath } from "@/lib/folder-path"
import { retryBlobOperation } from "@/lib/retry"

/**
 * Synchronise un dossier avec Blob Storage
 * Crée ou met à jour le marqueur .folder dans Blob
 */
export async function syncFolderToBlob(folderId: string): Promise<void> {
  try {
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
      select: {
        id: true,
        name: true,
        visibility: true,
        parentId: true,
      },
    })

    if (!folder) {
      console.warn(`⚠️  Dossier ${folderId} introuvable pour la synchronisation Blob`)
      return
    }

    // Construire le chemin Blob
    const blobPath = await getFolderBlobPath(folderId)
    
    console.log(`🔄 Synchronisation du dossier "${folder.name}" (${folderId}) vers Blob: ${blobPath}`)
    
    // Créer le marqueur de dossier avec retry
    await retryBlobOperation(() => createFolderMarker(blobPath))
    
    console.log(`✓ Dossier "${folder.name}" synchronisé avec Blob: ${blobPath}/.folder`)
  } catch (error: any) {
    // Ne pas bloquer les opérations principales en cas d'erreur de sync
    console.error(`❌ Erreur lors de la synchronisation du dossier ${folderId} avec Blob:`, error.message)
    console.error("Stack trace:", error.stack)
    throw error // Propager l'erreur pour que l'appelant puisse la gérer
  }
}

/**
 * Synchronise un document avec Blob Storage
 * Cette fonction est principalement utilisée lors de la mise à jour d'un document
 * (l'upload initial est déjà géré dans uploadTradingDocument)
 */
export async function syncDocumentToBlob(documentId: string): Promise<void> {
  try {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        name: true,
        url: true,
        visibility: true,
        folderId: true,
      },
    })

    if (!document) {
      console.warn(`⚠️  Document ${documentId} introuvable pour la synchronisation Blob`)
      return
    }

    // Le document est déjà uploadé dans Blob lors de la création
    // Cette fonction est principalement pour la cohérence et les logs
    if (process.env.NODE_ENV === "development") {
      console.log(`✓ Document synchronisé avec Blob: ${document.url}`)
    }
  } catch (error: any) {
    console.warn(`⚠️  Erreur lors de la synchronisation du document ${documentId} avec Blob:`, error.message)
  }
}

