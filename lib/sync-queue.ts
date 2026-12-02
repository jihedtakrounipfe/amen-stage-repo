/**
 * Queue asynchrone pour les opérations de synchronisation Blob
 * Permet d'exécuter les synchronisations en arrière-plan sans bloquer les opérations principales
 */

interface SyncTask {
  type: "document" | "folder"
  id: string
  timestamp: number
}

// Queue de synchronisation
const syncQueue: SyncTask[] = []
let isProcessing = false

/**
 * Ajoute une tâche de synchronisation à la queue
 */
export function queueSync(type: "document" | "folder", id: string): void {
  syncQueue.push({
    type,
    id,
    timestamp: Date.now(),
  })

  // Démarrer le traitement si ce n'est pas déjà en cours
  if (!isProcessing) {
    processQueue()
  }
}

/**
 * Traite la queue de synchronisation de manière asynchrone
 */
async function processQueue(): Promise<void> {
  if (isProcessing || syncQueue.length === 0) {
    return
  }

  isProcessing = true

  // Traiter les tâches en arrière-plan
  setImmediate(async () => {
    while (syncQueue.length > 0) {
      const task = syncQueue.shift()
      if (!task) break

      try {
        if (task.type === "document") {
          const { syncDocumentToBlob } = await import("@/lib/sync-bdd-to-blob")
          await syncDocumentToBlob(task.id)
        } else if (task.type === "folder") {
          const { syncFolderToBlob } = await import("@/lib/sync-bdd-to-blob")
          await syncFolderToBlob(task.id)
        }
      } catch (error: any) {
        // Logger l'erreur mais ne pas bloquer
        console.warn(`⚠️  Erreur lors de la synchronisation ${task.type} ${task.id}:`, error.message)
      }
    }

    isProcessing = false

    // Si de nouvelles tâches ont été ajoutées pendant le traitement, continuer
    if (syncQueue.length > 0) {
      processQueue()
    }
  })
}

/**
 * Vide la queue de synchronisation
 * Utile pour les tests
 */
export function clearSyncQueue(): void {
  syncQueue.length = 0
  isProcessing = false
}


