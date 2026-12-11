export type DownloadUser = { id: string; role: string }

export type DownloadDocument = {
  userId: string
  visibility: "PRIVATE" | "COMPANY"
  folderId: string | null
}

export type DownloadDecision = "allow" | "unauthenticated" | "not-found"

/**
 * Règles déjà présentes dans la route de téléchargement et les dossiers :
 * une session est exigée, un PRIVATE n'appartient qu'à son propriétaire,
 * un dossier suit le droit de lecture, un COMPANY sans dossier est lisible
 * par la session. Aucun rôle ne contourne le PRIVATE d'un autre utilisateur.
 * L'absence et le refus renvoient le même résultat pour ne pas révéler l'objet.
 *
 * Ces règles sont des contrôles *applicatifs*. Elles ne changent pas le fait
 * qu'un Blob public reste lisible via son URL CDN (voir lib/blob-access.ts).
 */
export function decideDocumentDownload(input: {
  user: DownloadUser | null
  document: DownloadDocument | null
  folderReadable: boolean
}): DownloadDecision {
  if (!input.user) return "unauthenticated"
  if (!input.document) return "not-found"
  if (input.document.visibility === "PRIVATE" && input.document.userId !== input.user.id) return "not-found"
  if (input.document.folderId && !input.folderReadable) return "not-found"
  return "allow"
}

export function contentDispositionHeader(mode: "inline" | "attachment", filename: string): string {
  const cleaned = filename.replace(/[\r\n"\\]/g, "").slice(0, 180) || "document"
  const ascii = cleaned.replace(/[^\x20-\x7e]/g, "_")
  if (ascii === cleaned) return `${mode}; filename="${cleaned}"`
  return `${mode}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(cleaned)}`
}

export function contentDispositionAttachment(filename: string): string {
  return contentDispositionHeader("attachment", filename)
}

/** Types qu'un navigateur affiche sans exécuter de script. SVG, HTML et XML n'en font pas partie. */
const INLINE_SAFE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
  "application/pdf",
])

export function isInlineSafeType(mimeType: string | null | undefined): boolean {
  const base = (mimeType ?? "").toLowerCase().split(";")[0]?.trim() ?? ""
  return INLINE_SAFE_TYPES.has(base)
}

/**
 * En-têtes d'un fichier stocké renvoyé par l'application (même origine que la session).
 * Un type actif est forcé en téléchargement binaire, et le bac à sable CSP neutralise tout script.
 */
export function storedFileHeaders(input: {
  mimeType: string | null | undefined
  filename: string
  mode: "inline" | "attachment"
}): Record<string, string> {
  const safe = isInlineSafeType(input.mimeType)
  const mode = input.mode === "inline" && safe ? "inline" : "attachment"
  const active = /html|xml|svg|javascript|ecmascript/i.test(input.mimeType ?? "")
  const contentType = !input.mimeType || active ? "application/octet-stream" : input.mimeType
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Disposition": contentDispositionHeader(mode, input.filename),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  }
  // Le lecteur PDF de Chrome refuse de s'ouvrir dans un document en bac à sable.
  if (contentType.toLowerCase().split(";")[0]?.trim() !== "application/pdf") {
    headers["Content-Security-Policy"] = "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'"
  }
  return headers
}
