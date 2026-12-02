/**
 * Indexation moteurs de recherche.
 * - Production Vercel : activée par défaut
 * - Preview / local : désactivée (sauf ENABLE_SEARCH_INDEXING=true)
 * - Forcer off : DISABLE_SEARCH_INDEXING=true
 */
export function isSearchIndexingEnabled(): boolean {
  if (process.env.DISABLE_SEARCH_INDEXING === "true") return false
  if (process.env.ENABLE_SEARCH_INDEXING === "true") return true
  return process.env.VERCEL_ENV === "production"
}
