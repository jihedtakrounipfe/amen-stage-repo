/**
 * Accès Blob (C-01 / API-15 / APP-18).
 *
 * Un proxy serveur qui streame un objet Vercel Blob *public* ne le rend PAS privé :
 * quiconque possède l'URL CDN peut toujours le lire sans session applicative.
 * Seul un objet dans un store privé (hôte `*.private.blob.vercel-storage.com`),
 * lu via le SDK authentifié, est réellement inaccessible au public.
 *
 * Les contrôles app (download / share / roles) restent nécessaires ; ils ne
 * remplacent pas le cloisonnement au niveau stockage.
 */

export type BlobAccessMode = "public" | "private"

export type BlobUrlKind = "private-store" | "public-store" | "unknown"

export type DocumentBlobVisibility = "PRIVATE" | "COMPANY"

export const PRIVATE_BLOB_UNAVAILABLE_MESSAGE =
  "Stockage Blob privé non configuré : impossible d'uploader un document PRIVATE en public. " +
  "Définissez BLOB_PRIVATE_READ_WRITE_TOKEN (store privé dédié) ou BLOB_STORE_ACCESS=private " +
  "si le store connecté à BLOB_TRADING_READ_WRITE_TOKEN est privé."

export type BlobEnv = Record<string, string | undefined>

/** Store privé dédié, ou store principal déclaré privé. */
export function isPrivateBlobConfigured(env: BlobEnv = process.env): boolean {
  if (env.BLOB_STORE_ACCESS === "private") return true
  const dedicated = env.BLOB_PRIVATE_READ_WRITE_TOKEN?.trim()
  return Boolean(dedicated)
}

export function assertPrivateBlobConfigured(env: BlobEnv = process.env): void {
  if (!isPrivateBlobConfigured(env)) {
    throw new Error(PRIVATE_BLOB_UNAVAILABLE_MESSAGE)
  }
}

/**
 * Mode d'upload demandé pour une visibilité document.
 * PRIVATE → private (ou échec clair si non configuré).
 * COMPANY → public, sauf si le store principal est entièrement privé.
 */
export function blobAccessForVisibility(
  visibility: DocumentBlobVisibility,
  env: BlobEnv = process.env,
): BlobAccessMode {
  if (env.BLOB_STORE_ACCESS === "private") {
    return "private"
  }
  if (visibility === "PRIVATE") {
    assertPrivateBlobConfigured(env)
    return "private"
  }
  return "public"
}

export function classifyBlobUrl(url: string): BlobUrlKind {
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host.includes(".private.blob.")) return "private-store"
    if (host.includes("blob.vercel-storage.com") || host.includes("blob.vercel.com")) {
      return "public-store"
    }
    return "unknown"
  } catch {
    return "unknown"
  }
}

export function isPrivateBlobUrl(url: string): boolean {
  return classifyBlobUrl(url) === "private-store"
}

/**
 * True si l'objet reste lisible sans authentification Blob (URL publique).
 * Un document PRIVATE sur ce genre d'URL n'est protégé que par l'app, pas par le stockage.
 */
export function isPubliclyReadableBlobUrl(url: string): boolean {
  return classifyBlobUrl(url) === "public-store"
}

export type MigrationCandidate = {
  reason: "private-visibility-on-public-blob"
  storage: BlobUrlKind
  appProtectedOnly: true
}

/** Classe un enregistrement existant sans migrer les octets. */
export function classifyStoredDocument(input: {
  visibility: DocumentBlobVisibility
  url: string
}): { status: "private-at-rest" | "public-at-rest" | "unknown"; migration?: MigrationCandidate } {
  const storage = classifyBlobUrl(input.url)
  if (storage === "private-store") {
    return { status: "private-at-rest" }
  }
  if (storage === "public-store") {
    if (input.visibility === "PRIVATE") {
      return {
        status: "public-at-rest",
        migration: {
          reason: "private-visibility-on-public-blob",
          storage,
          appProtectedOnly: true,
        },
      }
    }
    return { status: "public-at-rest" }
  }
  return { status: "unknown" }
}

/** Liste pure des objets PRIVATE encore sur Blob public (à migrer côté ops, hors scope code). */
export function listPrivateDocsNeedingBlobMigration<T extends { visibility: DocumentBlobVisibility; url: string }>(
  docs: T[],
): Array<T & { migration: MigrationCandidate }> {
  const out: Array<T & { migration: MigrationCandidate }> = []
  for (const doc of docs) {
    const classified = classifyStoredDocument(doc)
    if (classified.migration) out.push({ ...doc, migration: classified.migration })
  }
  return out
}
