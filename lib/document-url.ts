/**
 * URLs applicatives de téléchargement / prévisualisation.
 *
 * Ces routes appliquent les contrôles session/share. Elles ne rendent pas
 * privé un objet encore stocké sur un Blob public : l'URL Vercel reste
 * lisible hors app tant que l'objet n'a pas été migré vers un store privé.
 */

/**
 * Génère une URL sécurisée pour télécharger un document
 * @param documentId ID du document
 * @param download Si true, force le téléchargement
 * @returns URL vers l'endpoint API sécurisé
 */
export function getDocumentDownloadUrl(documentId: string, download: boolean = false): string {
  const baseUrl = typeof window !== "undefined" 
    ? window.location.origin 
    : process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || "http://localhost:3000"
  
  return `${baseUrl}/api/documents/${documentId}/download${download ? "?download=true" : ""}`
}

/**
 * Génère une URL sécurisée pour prévisualiser un document
 * @param documentId ID du document
 * @returns URL vers l'endpoint API sécurisé
 */
export function getDocumentPreviewUrl(documentId: string): string {
  return getDocumentDownloadUrl(documentId, false)
}


