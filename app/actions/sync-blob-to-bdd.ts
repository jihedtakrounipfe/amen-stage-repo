"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { listBlobFiles } from "@/lib/vercel-blob"
import { BusinessUnit, DocumentType, DocumentVisibility } from "@prisma/client"
import { revalidatePath } from "next/cache"

interface SyncOptions {
  prefix?: string // Préfixe Blob à synchroniser (ex: "TRADING_ENT/", "TRADING_PRIV/")
  mode: "dry-run" | "execute" // Mode simulation ou exécution réelle
  orphanAction: "ignore" | "create" | "delete" // Action sur les fichiers orphelins
}

interface SyncResult {
  success: boolean
  error?: string
  report?: {
    total: number
    created: number
    updated: number
    ignored: number
    errors: number
    details: Array<{
      pathname: string
      url: string
      status: "created" | "updated" | "ignored" | "error"
      message?: string
    }>
  }
}

/**
 * Synchronise les fichiers Blob Storage vers la base de données
 * Compare les fichiers dans Blob avec les documents en BDD et met à jour en conséquence
 */
export async function syncBlobToBdd(options: SyncOptions): Promise<SyncResult> {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read") // Permission minimale pour lire

    const { prefix, mode, orphanAction } = options

    // Lister les fichiers dans Blob Storage
    const blobFiles = await listBlobFiles(prefix)

    // Ignorer les marqueurs de dossier (.folder)
    const actualFiles = blobFiles.filter((file) => !file.pathname.endsWith(".folder"))

    const report = {
      total: actualFiles.length,
      created: 0,
      updated: 0,
      ignored: 0,
      errors: 0,
      details: [] as Array<{
        pathname: string
        url: string
        status: "created" | "updated" | "ignored" | "error"
        message?: string
      }>,
    }

    // Pour chaque fichier Blob, chercher le document correspondant en BDD
    for (const blobFile of actualFiles) {
      try {
        // Chercher le document par URL Blob
        const existingDocument = await prisma.document.findFirst({
          where: {
            url: blobFile.url,
            businessUnit: BusinessUnit.TRADING,
          },
          include: {
            user: true,
            folder: true,
          },
        })

        if (existingDocument) {
          // Document trouvé - vérifier la cohérence
          const needsUpdate =
            existingDocument.size !== blobFile.size ||
            new Date(existingDocument.updatedAt).getTime() < blobFile.uploadedAt.getTime()

          if (needsUpdate && mode === "execute") {
            await prisma.document.update({
              where: { id: existingDocument.id },
              data: {
                size: blobFile.size,
                updatedAt: blobFile.uploadedAt,
              },
            })
            report.updated++
            report.details.push({
              pathname: blobFile.pathname,
              url: blobFile.url,
              status: "updated",
              message: "Métadonnées mises à jour",
            })
          } else {
            report.ignored++
            report.details.push({
              pathname: blobFile.pathname,
              url: blobFile.url,
              status: "ignored",
              message: needsUpdate ? "Mise à jour nécessaire (mode dry-run)" : "Déjà à jour",
            })
          }
        } else {
          // Document non trouvé - fichier orphelin dans Blob
          if (orphanAction === "create" && mode === "execute") {
            // Extraire le nom du fichier du pathname
            const pathParts = blobFile.pathname.split("/")
            const filename = pathParts[pathParts.length - 1]

            // Déterminer la visibilité depuis le préfixe
            const visibility =
              blobFile.pathname.startsWith("private/") || blobFile.pathname.startsWith("private-")
                ? DocumentVisibility.PRIVATE
                : DocumentVisibility.COMPANY

            // Trouver ou créer le dossier correspondant si le chemin contient des sous-dossiers
            let folderId: string | null = null
            if (pathParts.length > 2) {
              // Il y a des sous-dossiers (ex: "company/folder1/subfolder/file.pdf")
              // Pour simplifier, on crée le document sans dossier pour l'instant
              // Une amélioration future pourrait créer les dossiers manquants
            }

            // Créer le document en BDD
            await prisma.document.create({
              data: {
                type: DocumentType.OTHER,
                name: filename,
                url: blobFile.url,
                size: blobFile.size,
                mimeType: null, // Non disponible depuis l'API Blob
                userId: user.id, // Utiliser l'utilisateur actuel comme propriétaire
                businessUnit: BusinessUnit.TRADING,
                visibility,
                folderId: folderId || null,
              },
            })

            report.created++
            report.details.push({
              pathname: blobFile.pathname,
              url: blobFile.url,
              status: "created",
              message: "Document créé depuis Blob",
            })
          } else if (orphanAction === "delete" && mode === "execute") {
            // Supprimer le fichier Blob (non implémenté pour l'instant)
            report.ignored++
            report.details.push({
              pathname: blobFile.pathname,
              url: blobFile.url,
              status: "ignored",
              message: "Suppression Blob non implémentée",
            })
          } else {
            report.ignored++
            report.details.push({
              pathname: blobFile.pathname,
              url: blobFile.url,
              status: "ignored",
              message: `Fichier orphelin (action: ${orphanAction}, mode: ${mode})`,
            })
          }
        }
      } catch (error: any) {
        report.errors++
        report.details.push({
          pathname: blobFile.pathname,
          url: blobFile.url,
          status: "error",
          message: error.message || "Erreur inconnue",
        })
        console.error(`Erreur lors du traitement de ${blobFile.pathname}:`, error)
      }
    }

    if (mode === "execute") {
      revalidatePath("/admin/trading/documents")
      revalidatePath("/admin/trading/documents/sync")
    }

    return {
      success: true,
      report,
    }
  } catch (error: any) {
    console.error("Error syncing Blob to BDD:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la synchronisation",
    }
  }
}


