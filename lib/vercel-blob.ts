import { put, list, del } from "@vercel/blob"
import { retryBlobOperation } from "@/lib/retry"
import { safeBlobPath } from "@/lib/appsec-paths"
import { redactString, safeErrorSummary } from "@/lib/log-redaction"
import {
  type BlobAccessMode,
  assertPrivateBlobConfigured,
  isPrivateBlobConfigured,
} from "@/lib/blob-access"
import { resolveUploadToken } from "@/lib/private-blob"

/**
 * Crée un "marqueur" de dossier dans Blob Storage
 * Vercel Blob ne supporte pas les dossiers vides, donc on crée un fichier .folder
 * pour marquer l'existence du dossier dans l'arborescence
 */
export async function createFolderMarker(folderPath: string): Promise<void> {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN

  if (!token) {
    const error = new Error("Token Vercel Blob manquant")
    console.error("❌", error.message)
    throw error
  }

  try {
    // Créer un fichier avec l'extension .folder pour marquer le dossier
    // Vercel Blob nécessite un contenu non vide, donc on utilise un espace
    const markerPath = `${folderPath}/.folder`
    const markerBlob = new Blob([" "], { type: "text/plain" })
    
    console.log(`📁 Création du marqueur de dossier: ${markerPath}`)
    
    await put(markerPath, markerBlob, {
      access: "public",
      token,
      addRandomSuffix: false, // Pas de suffixe pour les marqueurs de dossier
    })
    
    console.log(`✓ Marqueur de dossier créé: ${markerPath}`)
  } catch (error: any) {
    // Ignorer l'erreur si le marqueur existe déjà
    if (error.message?.includes("already exists") || error.message?.includes("duplicate")) {
      console.log(`ℹ️  Marqueur de dossier déjà existant: ${folderPath}/.folder`)
      return // Succès silencieux si le marqueur existe déjà
    }
    
    // Pour toutes les autres erreurs, les logger et les propager
    console.error(`❌ Impossible de créer le marqueur de dossier: ${folderPath}`, error.message)
    console.error("Détails de l'erreur:", error)
    throw error // Propager l'erreur pour que l'appelant puisse la gérer
  }
}

/**
 * Valide la configuration de Vercel Blob
 * @returns true si le token est configuré, false sinon
 */
export function validateBlobConfig(): boolean {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN

  if (!token) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "⚠️  Vercel Blob token manquant. Configurez BLOB_TRADING_READ_WRITE_TOKEN dans votre .env"
      )
      console.warn(
        "   Pour obtenir un token : https://vercel.com/docs/storage/vercel-blob"
      )
    }
    return false
  }

  if (process.env.NODE_ENV === "development") {
    console.log("✓ Vercel Blob configuré correctement")
  }

  return true
}

/**
 * Upload un fichier vers Vercel Blob Storage.
 * `access: "private"` exige un store privé configuré (pas de cast silencieux vers public).
 */
export async function uploadToBlob(
  filename: string,
  file: File | Blob,
  options?: {
    access?: BlobAccessMode
    addRandomSuffix?: boolean
    allowOverwrite?: boolean
    pathPrefix?: string // Préfixe pour organiser les fichiers (ex: "TRADING_PRIV/", "TRADING_ENT/")
  }
) {
  const access: BlobAccessMode = options?.access ?? "public"

  if (access === "private") {
    assertPrivateBlobConfigured()
  }

  const token = resolveUploadToken(access)
  if (!token) {
    const errorMessage =
      access === "private"
        ? "Token Blob privé manquant. Configurez BLOB_PRIVATE_READ_WRITE_TOKEN ou BLOB_TRADING_READ_WRITE_TOKEN (store privé)."
        : "Token Vercel Blob manquant. Configurez BLOB_TRADING_READ_WRITE_TOKEN dans votre .env"
    console.error("❌", errorMessage)
    throw new Error(errorMessage)
  }

  try {
    // Nom fourni par le client : la clé reste sous le préfixe (pas de « .. », séparateurs ni caractères de contrôle)
    const fullPath = safeBlobPath(options?.pathPrefix, filename)

    const blob = await retryBlobOperation(() =>
      access === "private"
        ? put(fullPath, file, {
            access: "private",
            token,
            addRandomSuffix: options?.addRandomSuffix ?? true,
            allowOverwrite: options?.allowOverwrite ?? false,
          })
        : put(fullPath, file, {
            access: "public",
            token,
            addRandomSuffix: options?.addRandomSuffix ?? true,
            allowOverwrite: options?.allowOverwrite ?? false,
          }),
    )

    return blob
  } catch (error: any) {
    console.error("Erreur lors de l'upload vers Vercel Blob:", safeErrorSummary(error))

    if (access === "private" && !isPrivateBlobConfigured()) {
      throw error
    }

    const summary = String(error?.message || "")
    if (
      access === "private" &&
      (/access/i.test(summary) || /private/i.test(summary) || /store/i.test(summary))
    ) {
      throw new Error(
        "Échec upload Blob privé : le store configuré n'accepte peut‑être que le public. " +
          "Créez un Blob store Private et renseignez BLOB_PRIVATE_READ_WRITE_TOKEN. " +
          "Aucun fallback vers access public n'est effectué.",
      )
    }

    if (summary.includes("token") || summary.includes("unauthorized")) {
      throw new Error(
        "Token Vercel Blob invalide ou expiré. Vérifiez votre configuration dans .env"
      )
    }

    if (summary.includes("size") || summary.includes("too large")) {
      throw new Error("Le fichier est trop volumineux pour Vercel Blob")
    }

    throw new Error(summary || "Erreur lors de l'upload vers Vercel Blob")
  }
}

/**
 * Liste les fichiers dans Vercel Blob Storage avec un préfixe optionnel
 * Utilise l'API REST de Vercel Blob
 * @param prefix Préfixe pour filtrer les fichiers (ex: "TRADING_ENT/", "TRADING_PRIV/")
 * @returns Liste des fichiers avec leurs métadonnées
 */
export async function listBlobFiles(prefix?: string): Promise<Array<{
  url: string
  pathname: string
  size: number
  uploadedAt: Date
}>> {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN

  if (!token) {
    throw new Error("Token Vercel Blob manquant")
  }

  try {
    // Utiliser l'API REST de Vercel Blob
    const url = new URL("https://blob.vercel-storage.com/list")
    if (prefix) {
      url.searchParams.set("prefix", prefix)
    }

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    if (!response.ok) {
      // Si le préfixe n'existe pas (404), retourner une liste vide au lieu de lancer une erreur
      if (response.status === 404) {
        console.log(`ℹ️  Préfixe "${prefix}" non trouvé dans Blob (retour d'une liste vide)`)
        return []
      }
      throw new Error(`Erreur API Vercel Blob: ${response.statusText}`)
    }

    const data = await response.json()
    
    // Formater les résultats
    return (data.blobs || []).map((blob: any) => ({
      url: blob.url,
      pathname: blob.pathname,
      size: blob.size || 0,
      uploadedAt: new Date(blob.uploadedAt || blob.createdAt || Date.now()),
    }))
  } catch (error: any) {
    console.error("❌ Erreur lors de la liste des fichiers Blob:", error)
    throw new Error(error.message || "Erreur lors de la liste des fichiers Blob")
  }
}

/**
 * Génère une URL signée pour accéder à un fichier Blob de manière sécurisée
 * Note: Vercel Blob ne supporte pas nativement les URLs signées comme AWS S3.
 * Cette fonction génère une URL vers notre endpoint API qui vérifie les permissions.
 * @param documentId ID du document dans la BDD
 * @param expiresIn Durée de validité en secondes (défaut: 1 heure)
 * @returns URL signée vers l'endpoint de téléchargement
 */
export function getSignedUrl(documentId: string, expiresIn: number = 3600): string {
  // Pour l'instant, on utilise l'endpoint API qui vérifie les permissions
  // Dans le futur, on pourrait ajouter un token JWT temporaire
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || "http://localhost:3000"
  return `${baseUrl}/api/documents/${documentId}/download`
}

/**
 * Supprime un marqueur de dossier dans Blob Storage
 * @param folderPath Chemin du dossier (ex: "company/folder1/subfolder")
 * @returns Objet avec success: true
 */
export async function deleteFolderMarker(folderPath: string): Promise<void> {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN

  if (!token) {
    throw new Error("Token Vercel Blob manquant pour la suppression")
  }

  // Construire le chemin du marqueur
  const markerPath = `${folderPath}/.folder`
  console.log(`🗑️  Tentative de suppression du marqueur: ${markerPath}`)
  
  try {
    // Utiliser le SDK Vercel Blob pour lister et supprimer
    // Essayer d'abord avec le préfixe exact du dossier (sans .folder)
    const folderPrefix = folderPath.endsWith('/') ? folderPath : `${folderPath}/`
    console.log(`   Recherche du marqueur avec le préfixe du dossier: ${folderPrefix}`)
    
    let markerBlob = null
    try {
      const { blobs } = await list({
        prefix: folderPrefix,
        token,
      })
      
      console.log(`   ${blobs.length} fichier(s) trouvé(s) avec le préfixe ${folderPrefix}`)
      
      // Chercher le marqueur exact
      markerBlob = blobs.find(blob => blob.pathname === markerPath || blob.pathname.endsWith('/.folder'))
      
      if (markerBlob) {
        console.log(`   ✓ Marqueur trouvé: ${markerBlob.pathname}`)
      }
    } catch (listError: any) {
      console.warn(`   ⚠️  Erreur lors de la liste avec préfixe ${folderPrefix}:`, listError.message)
    }
    
    // Si le marqueur n'a pas été trouvé, essayer avec le chemin complet du marqueur
    if (!markerBlob) {
      console.log(`   Tentative avec le préfixe exact du marqueur: ${markerPath}`)
      try {
        const { blobs } = await list({
          prefix: markerPath,
          token,
        })
        
        console.log(`   ${blobs.length} fichier(s) trouvé(s) avec le préfixe ${markerPath}`)
        markerBlob = blobs.find(blob => blob.pathname === markerPath)
        
        if (markerBlob) {
          console.log(`   ✓ Marqueur trouvé: ${markerBlob.pathname}`)
        }
      } catch (listError2: any) {
        console.warn(`   ⚠️  Erreur lors de la liste avec préfixe ${markerPath}:`, listError2.message)
      }
    }
    
    // Si toujours pas trouvé, essayer avec le préfixe racine pour trouver tous les .folder
    if (!markerBlob) {
      const rootPrefix = folderPath.split('/')[0] // "TRADING_ENT" ou "TRADING_PRIV"
      console.log(`   Tentative avec le préfixe racine pour trouver tous les marqueurs: ${rootPrefix}`)
      try {
        const { blobs } = await list({
          prefix: rootPrefix,
          token,
        })
        
        console.log(`   ${blobs.length} fichier(s) trouvé(s) avec le préfixe ${rootPrefix}`)
        
        // Chercher tous les fichiers .folder et trouver celui qui correspond
        const allMarkers = blobs.filter(blob => blob.pathname.endsWith('/.folder'))
        console.log(`   ${allMarkers.length} marqueur(s) .folder trouvé(s)`)
        
        // Chercher le marqueur qui correspond exactement au chemin
        markerBlob = allMarkers.find(blob => blob.pathname === markerPath)
        
        if (!markerBlob) {
          // Essayer aussi avec une correspondance partielle (au cas où le chemin serait légèrement différent)
          const folderName = folderPath.split('/').pop() || ''
          markerBlob = allMarkers.find(blob => 
            blob.pathname.includes(`/${folderName}/.folder`) || 
            blob.pathname.endsWith(`${folderPath}/.folder`)
          )
        }
        
        if (markerBlob) {
          console.log(`   ✓ Marqueur trouvé via recherche large: ${markerBlob.pathname}`)
        } else {
          // Afficher tous les marqueurs trouvés pour le débogage
          console.log(`   Marqueurs .folder trouvés:`)
          allMarkers.slice(0, 10).forEach(m => console.log(`     - ${m.pathname}`))
          if (allMarkers.length > 10) {
            console.log(`     ... et ${allMarkers.length - 10} autres`)
          }
        }
      } catch (listError3: any) {
        console.warn(`   ⚠️  Erreur lors de la liste avec préfixe racine:`, listError3.message)
      }
    }
    
    // Si le marqueur a été trouvé, le supprimer
    if (markerBlob) {
      console.log(`   Pathname du marqueur: ${markerBlob.pathname}`)
      console.log(`   Suppression du marqueur...`)
      
      let deleted = false
      
      // Essayer d'abord avec le SDK del()
      try {
        await del([markerBlob.url], { token })
        console.log(`✓ Suppression effectuée via SDK del()`)
        deleted = true
      } catch (delError: any) {
        console.warn(`⚠️  Erreur lors de la suppression via SDK del():`, delError.message)
        // Continuer avec l'API REST
      }
      
      // Si le SDK a échoué ou pour être sûr, essayer aussi avec l'API REST
      if (!deleted) {
        try {
          console.log(`   Tentative de suppression via API REST...`)
          const pathname = markerBlob.pathname
          const apiUrl = `https://blob.vercel-storage.com/${pathname}`
          
          const response = await retryBlobOperation(
            async () => {
              const res = await fetch(apiUrl, {
                method: "DELETE",
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              })
              return res
            }
          )
          
          if (response.ok) {
            console.log(`✓ Suppression effectuée via API REST`)
            deleted = true
          } else {
            const errorText = await response.text().catch(() => response.statusText)
            throw new Error(`Erreur API REST (${response.status}): ${errorText}`)
          }
        } catch (restError: any) {
          console.error(`❌ Erreur lors de la suppression via API REST:`, restError.message)
          throw restError
        }
      }
      
      // Vérifier que la suppression a bien fonctionné
      if (deleted) {
        console.log(`   Vérification de la suppression...`)
        await new Promise(resolve => setTimeout(resolve, 1000)) // Attendre un peu plus pour la propagation
        
        try {
          const { blobs: verifyBlobs } = await list({
            prefix: folderPrefix,
            token,
          })
          
          const stillExists = verifyBlobs.find(blob => blob.pathname === markerPath)
          if (stillExists) {
            console.error(`❌ Le marqueur existe toujours après la suppression!`)
            console.error(`   Pathname toujours présent: ${stillExists.pathname}`)
            console.error(`   Tentative de suppression supplémentaire via API REST...`)
            
            // Essayer une dernière fois avec l'API REST directement
            const pathname = markerPath
            const apiUrl = `https://blob.vercel-storage.com/${pathname}`
            const finalResponse = await fetch(apiUrl, {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`,
              },
            })
            
            if (finalResponse.ok) {
              console.log(`✓ Suppression finale effectuée via API REST`)
            } else {
              const errorText = await finalResponse.text().catch(() => finalResponse.statusText)
              console.error(`❌ Échec de la suppression finale: ${finalResponse.status} - ${errorText}`)
            }
          } else {
            console.log(`✓ Marqueur de dossier supprimé avec succès et vérifié: ${markerPath}`)
          }
        } catch (verifyError: any) {
          console.warn(`⚠️  Erreur lors de la vérification:`, verifyError.message)
        }
      }
    } else {
      // Si le marqueur n'est pas trouvé, essayer de le supprimer directement par son chemin
      console.log(`   Marqueur non trouvé dans les listes, tentative de suppression directe...`)
      
      // Construire l'URL du marqueur directement
      // Les URLs Vercel Blob sont généralement de la forme: https://[hash].public.blob.vercel-storage.com/[pathname]
      // Mais on ne peut pas construire l'URL sans connaître le hash, donc on essaie avec del en utilisant le pathname
      try {
        // Essayer de supprimer en utilisant le pathname directement
        // Note: del() nécessite une URL, donc on doit d'abord trouver le blob
        // Si on ne peut pas le trouver, on considère qu'il n'existe plus
        console.log(`ℹ️  Marqueur non trouvé, considéré comme déjà supprimé: ${markerPath}`)
      } catch (directError: any) {
        console.log(`ℹ️  Marqueur déjà supprimé ou introuvable: ${markerPath}`)
      }
    }
  } catch (error: any) {
    // Ne pas bloquer si le marqueur est déjà supprimé
    if (error.message?.includes("404") || error.message?.includes("not found") || error.message?.includes("Not Found")) {
      console.log(`ℹ️  Marqueur déjà supprimé: ${markerPath}`)
      return
    }
    console.error(`❌ Erreur lors de la suppression du marqueur de dossier ${markerPath}:`, error.message)
    console.error("Stack trace:", error.stack)
    throw error
  }
}

/**
 * Supprime un fichier de Vercel Blob Storage
 * Utilise le SDK del() en priorité, avec fallback sur l'API REST
 * @param url URL du fichier à supprimer
 * @returns Objet avec success: true
 */
export async function deleteFromBlob(url: string) {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN

  if (!token) {
    throw new Error("Token Vercel Blob manquant pour la suppression")
  }

  try {
    let pathnameHint = "blob"
    try {
      pathnameHint = new URL(url).pathname.replace(/^\//, "") || "blob"
    } catch {
      pathnameHint = "blob"
    }
    console.log(`Tentative de suppression Blob: ${redactString(pathnameHint)}`)
    
    let deleted = false

    // Essayer d'abord avec le SDK del() qui est plus fiable
    try {
      await del([url], { token })
      console.log(`Suppression effectuee via SDK del()`)
      deleted = true
    } catch (delError: any) {
      console.warn(`Erreur lors de la suppression via SDK del():`, safeErrorSummary(delError))
      // Continuer avec l'API REST
    }

    // Si le SDK a échoué, essayer avec l'API REST
    if (!deleted) {
      try {
        // Extraire le pathname de l'URL Blob
        // Les URLs Vercel Blob sont de la forme: https://[hash].public.blob.vercel-storage.com/[pathname]
        const urlObj = new URL(url)
        const pathname = urlObj.pathname.substring(1) // Enlever le slash initial

        console.log(`Tentative de suppression via API REST: ${redactString(pathname)}`)
        
        const response = await retryBlobOperation(
          () => fetch(`https://blob.vercel-storage.com/${pathname}`, {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          })
        )

        if (response.ok) {
          console.log(`✓ Suppression effectuée via API REST`)
          deleted = true
        } else {
          // Si le fichier n'existe pas, on considère que c'est OK (déjà supprimé)
          if (response.status === 404) {
            console.log("⚠️  Fichier déjà supprimé ou introuvable:", pathname)
            return { success: true }
          }
          const errorText = await response.text().catch(() => response.statusText)
          throw new Error(`Erreur API REST (${response.status}): ${errorText}`)
        }
      } catch (restError: any) {
        console.error(`❌ Erreur lors de la suppression via API REST:`, restError.message)
        // Si c'est une 404, considérer comme succès
        if (restError.message?.includes("404") || restError.message?.includes("not found")) {
          return { success: true }
        }
        throw restError
      }
    }

    // Vérifier que la suppression a bien fonctionné (optionnel, pour debug)
    if (deleted && process.env.NODE_ENV === "development") {
      try {
        // Attendre un peu pour que la suppression soit propagée
        await new Promise(resolve => setTimeout(resolve, 500))
        
        // Essayer de lister le fichier pour vérifier qu'il n'existe plus
        const { list } = await import("@vercel/blob")
        const urlObj = new URL(url)
        const pathname = urlObj.pathname.substring(1)
        const pathParts = pathname.split('/')
        const fileName = pathParts.pop() || ''
        const folderPrefix = pathParts.join('/')
        
        const { blobs } = await list({
          prefix: folderPrefix,
          token,
        })
        
        const fileStillExists = blobs.find(blob => blob.pathname === pathname)
        if (fileStillExists) {
          console.warn(`⚠️  Le fichier existe toujours après la suppression: ${pathname}`)
        } else {
          console.log(`✓ Vérification: fichier bien supprimé de Blob Storage`)
        }
      } catch (verifyError: any) {
        // Ne pas bloquer si la vérification échoue
        console.warn(`⚠️  Erreur lors de la vérification:`, verifyError.message)
      }
    }

    return { success: true }
  } catch (error: any) {
    console.error("❌ Erreur lors de la suppression du fichier Blob:", error)
    // Ne pas bloquer si le fichier est déjà supprimé
    if (error.message?.includes("404") || error.message?.includes("not found") || error.message?.includes("Not Found")) {
      console.log("ℹ️  Fichier déjà supprimé ou introuvable")
      return { success: true }
    }
    throw new Error(error.message || "Erreur lors de la suppression du fichier")
  }
}

// Validation au chargement du module en développement (côté serveur uniquement)
if (process.env.NODE_ENV === "development" && typeof window === "undefined") {
  // Appeler la validation de manière asynchrone pour ne pas bloquer le chargement
  setImmediate(() => {
    validateBlobConfig()
  })
}

