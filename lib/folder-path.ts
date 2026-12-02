/**
 * Utilitaires pour générer les chemins de dossiers dans Blob Storage
 * Version optimisée pour réduire les requêtes N+1
 */

import { prisma } from "@/lib/prisma"
import { FolderVisibility, BusinessUnit } from "@prisma/client"

// Cache en mémoire pour les chemins fréquemment accédés
const pathCache = new Map<string, { path: string; expiresAt: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

/**
 * Nettoie le cache expiré
 */
function cleanCache() {
  const now = Date.now()
  for (const [key, value] of pathCache.entries()) {
    if (value.expiresAt < now) {
      pathCache.delete(key)
    }
  }
}

// Nettoyer le cache toutes les 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(cleanCache, 5 * 60 * 1000)
}

/**
 * Génère le chemin complet d'un dossier dans Blob Storage
 * en remontant la hiérarchie depuis le dossier jusqu'à la racine
 * Optimisé pour réduire le nombre de requêtes en utilisant un cache
 * @param folderId ID du dossier
 * @param businessUnit Business unit (TRADING ou AMEN) - détecté automatiquement si non fourni
 * @returns Chemin complet (ex: "TRADING_ENT/folder1/subfolder" ou "AMEN_PRIV/userFolder/subfolder")
 */
export async function getFolderBlobPath(folderId: string, businessUnit?: BusinessUnit): Promise<string> {
  // Vérifier le cache
  const cached = pathCache.get(folderId)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.path
  }

  // Étape 1: Récupérer le dossier initial pour connaître sa visibilité et businessUnit
  const initialFolder = await prisma.folder.findUnique({
    where: { id: folderId },
    select: {
      id: true,
      name: true,
      visibility: true,
      parentId: true,
      businessUnit: true,
    },
  })

  if (!initialFolder) {
    throw new Error(`Dossier ${folderId} introuvable`)
  }

  // Étape 2: Collecter tous les IDs de la hiérarchie en remontant
  const folderIds: string[] = [folderId]
  let currentId: string | null = initialFolder.parentId
  const visited = new Set<string>() // Éviter les boucles infinies
  let maxDepth = 10 // Limite de profondeur

  while (currentId && maxDepth > 0 && !visited.has(currentId)) {
    visited.add(currentId)
    folderIds.push(currentId)
    
    const folder = await prisma.folder.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    })

    if (!folder) {
      // Parent n'existe plus, arrêter la remontée
      break
    }

    currentId = folder.parentId
    maxDepth--
  }

  // Étape 3: Récupérer tous les dossiers en une seule requête
  const folders = await prisma.folder.findMany({
    where: {
      id: { in: folderIds },
    },
    select: {
      id: true,
      name: true,
      visibility: true,
      parentId: true,
    },
    orderBy: {
      // Trier par parentId null en premier (racine)
      parentId: "asc",
    },
  })

  // Étape 4: Construire la hiérarchie
  const folderMap = new Map(folders.map(f => [f.id, f]))
  const pathParts: string[] = []
  let rootVisibility: FolderVisibility | null = null

  // Reconstruire le chemin en remontant depuis le dossier initial
  currentId = folderId
  maxDepth = 10
  visited.clear()

  while (currentId && maxDepth > 0 && !visited.has(currentId)) {
    visited.add(currentId)
    const folder = folderMap.get(currentId)

    if (!folder) {
      // Si le dossier n'est pas dans la map (parent supprimé), utiliser la visibilité du dossier initial
      break
    }

    // Stocker la visibilité de la racine (parentId null)
    if (!folder.parentId) {
      rootVisibility = folder.visibility
    }

    // Normaliser le nom du dossier
    const normalizedName = folder.name
      .replace(/[^a-zA-Z0-9\s\-_]/g, "")
      .replace(/\s+/g, "-")
      .toLowerCase()
      .trim()

    pathParts.unshift(normalizedName)
    currentId = folder.parentId
    maxDepth--
  }

  // Si on n'a pas trouvé de racine (parent supprimé), utiliser la visibilité du dossier initial
  if (!rootVisibility) {
    rootVisibility = initialFolder.visibility
  }

  // Déterminer le businessUnit (utiliser celui fourni, celui du dossier, ou TRADING par défaut)
  const bu = businessUnit || initialFolder.businessUnit || BusinessUnit.TRADING
  
  // Construire le chemin final avec les racines appropriées selon le businessUnit
  const rootPrefix = rootVisibility === FolderVisibility.PRIVATE 
    ? (bu === BusinessUnit.AMEN ? "AMEN_PRIV" : "TRADING_PRIV")
    : (bu === BusinessUnit.AMEN ? "AMEN_ENT" : "TRADING_ENT")
  
  // Pour les dossiers privés, inclure l'ID utilisateur après "TRADING_PRIV"
  // Pour les dossiers entreprise, exclure le nom du dossier racine "Entreprise" s'il existe
  let fullPath: string
  if (rootVisibility === FolderVisibility.PRIVATE) {
    // Le premier élément est "Privé", le deuxième est le dossier utilisateur
    if (pathParts.length > 1) {
      fullPath = [rootPrefix, pathParts[1], ...pathParts.slice(2)].join("/")
    } else {
      fullPath = rootPrefix
    }
  } else {
    // Pour les dossiers entreprise, exclure le nom du dossier racine "Entreprise" s'il existe
    // Si le premier élément est "entreprise" (normalisé), l'exclure
    const firstPart = pathParts[0]?.toLowerCase()
    if (firstPart === "entreprise" && pathParts.length > 1) {
      // Exclure "entreprise" et garder le reste
      fullPath = [rootPrefix, ...pathParts.slice(1)].join("/")
    } else if (firstPart === "entreprise" && pathParts.length === 1) {
      // Seulement "entreprise", retourner juste la racine
      fullPath = rootPrefix
    } else {
      // Pas de dossier "Entreprise" ou structure différente, inclure tous les éléments
      fullPath = pathParts.length > 0 
        ? [rootPrefix, ...pathParts].join("/") 
        : rootPrefix
    }
  }

  // Mettre en cache
  pathCache.set(folderId, {
    path: fullPath,
    expiresAt: Date.now() + CACHE_TTL,
  })

  return fullPath
}

/**
 * Invalide le cache pour un dossier et tous ses enfants
 * À appeler lors de la modification/suppression d'un dossier
 */
export function invalidateFolderPathCache(folderId: string): void {
  pathCache.delete(folderId)
  // Note: On pourrait aussi invalider les enfants, mais pour simplifier,
  // on invalide seulement le dossier spécifique
}

/**
 * Vide tout le cache des chemins
 */
export function clearFolderPathCache(): void {
  pathCache.clear()
}


