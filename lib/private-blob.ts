import { get } from "@vercel/blob"
import {
  type BlobAccessMode,
  type BlobEnv,
  isPrivateBlobConfigured,
  isPrivateBlobUrl,
} from "@/lib/blob-access"

/**
 * Lecture authentifiée d'un Blob.
 *
 * Pour un objet réellement privé : SDK `get` + token store privé.
 * Pour un objet encore public (héritage) : `fetch` HTTP anonyme — le proxy
 * applicatif ne change pas ce fait (voir lib/blob-access.ts).
 */

export function resolveBlobReadWriteToken(
  access: BlobAccessMode,
  env: BlobEnv = process.env,
): string | undefined {
  if (access === "private") {
    return (
      env.BLOB_PRIVATE_READ_WRITE_TOKEN?.trim() ||
      env.BLOB_TRADING_READ_WRITE_TOKEN?.trim() ||
      undefined
    )
  }
  return env.BLOB_TRADING_READ_WRITE_TOKEN?.trim() || undefined
}

export function resolveUploadToken(
  access: BlobAccessMode,
  env: BlobEnv = process.env,
): string | undefined {
  return resolveBlobReadWriteToken(access, env)
}

export type StoredBlobFetchResult = {
  body: ReadableStream<Uint8Array>
  contentType: string | null
  /** true si l'objet était sur store privé et lu via SDK */
  privateAtRest: boolean
  /** true si l'URL reste publiquement lisible hors app */
  publiclyReadableAtRest: boolean
}

/**
 * Récupère le contenu pour un proxy applicatif après contrôle d'autorisation.
 * Ne confère aucune confidentialité supplémentaire à un Blob public.
 */
export async function fetchStoredBlob(
  url: string,
  env: BlobEnv = process.env,
): Promise<StoredBlobFetchResult | null> {
  if (isPrivateBlobUrl(url)) {
    if (!isPrivateBlobConfigured(env) && !env.BLOB_TRADING_READ_WRITE_TOKEN?.trim()) {
      return null
    }
    const token = resolveBlobReadWriteToken("private", env)
    if (!token) return null
    const result = await get(url, { access: "private", token })
    if (!result || result.statusCode !== 200 || !result.stream) return null
    return {
      body: result.stream as ReadableStream<Uint8Array>,
      contentType: result.blob.contentType ?? null,
      privateAtRest: true,
      publiclyReadableAtRest: false,
    }
  }

  let upstream: Response
  try {
    upstream = await fetch(url, { cache: "no-store" })
  } catch {
    return null
  }
  if (!upstream.ok || !upstream.body) return null
  return {
    body: upstream.body,
    contentType: upstream.headers.get("content-type"),
    privateAtRest: false,
    publiclyReadableAtRest: true,
  }
}

/** Charge le contenu en mémoire (rename / move côté actions). */
export async function readStoredBlobAsBlob(url: string): Promise<Blob | null> {
  const stored = await fetchStoredBlob(url)
  if (!stored) return null
  return new Response(stored.body).blob()
}
