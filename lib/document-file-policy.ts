import { MAX_FILE_SIZE, isAllowedFileExtension, isAllowedMimeType } from "./document-constants"

export type UploadAssessment = {
  authenticated: boolean
  hasCreatePermission: boolean
  filename: string
  declaredType: string
  size: number
  bytes: Uint8Array
}

export type UploadVerdict = { ok: true } | { ok: false; error: string }

const SVG_ERROR = "Les fichiers SVG ne sont pas acceptés."
const MISMATCH_ERROR = "Le contenu du fichier ne correspond pas au type annoncé."
const EMPTY_ERROR = "Le fichier est vide."

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false
  return signature.every((value, index) => bytes[index] === value)
}

function asciiPrefix(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(0, 512)).toLowerCase()
}

export function isSvgUpload(filename: string, declaredType: string, bytes: Uint8Array): boolean {
  const extension = filename.toLowerCase().slice(filename.lastIndexOf("."))
  const mime = declaredType.toLowerCase().split(";")[0]?.trim() ?? ""
  if (extension === ".svg" || mime === "image/svg+xml" || mime === "image/svg") return true
  const prefix = asciiPrefix(bytes)
  return prefix.includes("<svg") || prefix.includes("<script") || prefix.includes("<?xml") || prefix.includes("<!doctype html") || prefix.includes("<html")
}

function matchesDeclaredType(declaredType: string, bytes: Uint8Array): boolean {
  const mime = declaredType.toLowerCase().split(";")[0]?.trim() ?? ""
  if (mime === "image/jpeg" || mime === "image/jpg") return startsWith(bytes, [0xff, 0xd8, 0xff])
  if (mime === "image/png") return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])
  if (mime === "image/gif") return startsWith(bytes, [0x47, 0x49, 0x46, 0x38])
  if (mime === "image/webp") return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && asciiPrefix(bytes).includes("webp")
  if (mime === "application/pdf") return startsWith(bytes, [0x25, 0x50, 0x44, 0x46])
  if (
    mime === "application/zip" ||
    mime.includes("officedocument") ||
    mime.includes("oasis.opendocument")
  ) {
    return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])
  }
  if (mime === "application/msword" || mime === "application/vnd.ms-excel" || mime === "application/vnd.ms-powerpoint") {
    return startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])
  }
  if (mime === "application/x-rar-compressed") return startsWith(bytes, [0x52, 0x61, 0x72, 0x21])
  if (mime === "application/x-7z-compressed") return startsWith(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])
  if (mime === "text/plain" || mime === "text/csv") return !bytes.includes(0)
  return false
}

export function assessDocumentUpload(input: UploadAssessment): UploadVerdict {
  if (!input.authenticated) return { ok: false, error: "Non authentifié" }
  if (!input.hasCreatePermission) return { ok: false, error: "Non autorisé" }
  if (input.size > MAX_FILE_SIZE || input.bytes.length > MAX_FILE_SIZE) {
    return { ok: false, error: `Le fichier est trop volumineux. Taille maximale: ${MAX_FILE_SIZE / (1024 * 1024)}MB` }
  }
  if (input.size <= 0 || input.bytes.length === 0) return { ok: false, error: EMPTY_ERROR }
  if (isSvgUpload(input.filename, input.declaredType, input.bytes)) return { ok: false, error: SVG_ERROR }
  if (!isAllowedMimeType(input.declaredType)) {
    return { ok: false, error: "Type de fichier non autorisé. Types acceptés: Images, PDF, Documents Office, Archives" }
  }
  if (!isAllowedFileExtension(input.filename)) {
    return { ok: false, error: "Extension de fichier non autorisée." }
  }
  if (!matchesDeclaredType(input.declaredType, input.bytes)) return { ok: false, error: MISMATCH_ERROR }
  return { ok: true }
}

export type MediaKind = "image" | "video"

export type MediaVerdict = { ok: true; extension: string; contentType: string } | { ok: false; error: string }

const MEDIA_TYPES: Record<MediaKind, Record<string, { extension: string; matches: (bytes: Uint8Array) => boolean }>> = {
  image: {
    "image/jpeg": { extension: "jpg", matches: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
    "image/jpg": { extension: "jpg", matches: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
    "image/png": { extension: "png", matches: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]) },
    "image/webp": {
      extension: "webp",
      matches: (bytes) => startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && ascii(bytes, 8, 12) === "WEBP",
    },
  },
  video: {
    "video/mp4": { extension: "mp4", matches: (bytes) => isoMediaBox(bytes) },
    "video/quicktime": { extension: "mov", matches: (bytes) => isoMediaBox(bytes) },
    "video/x-msvideo": {
      extension: "avi",
      matches: (bytes) => startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && ascii(bytes, 8, 12) === "AVI ",
    },
  },
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
  return String.fromCharCode(...bytes.subarray(from, to))
}

function isoMediaBox(bytes: Uint8Array): boolean {
  return ["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(ascii(bytes, 4, 8))
}

/**
 * Image ou vidéo publiée sur un stockage public : type déclaré en liste blanche, signature binaire vérifiée,
 * extension déduite du type (jamais du nom fourni par le client, qui pourrait finir en .html ou .svg).
 */
export function assessMediaUpload(input: {
  kind: MediaKind
  declaredType: string
  size: number
  bytes: Uint8Array
  maxBytes: number
}): MediaVerdict {
  if (input.size <= 0 || input.bytes.length === 0) return { ok: false, error: EMPTY_ERROR }
  if (input.size > input.maxBytes) {
    return { ok: false, error: `Fichier trop volumineux (max ${Math.round(input.maxBytes / (1024 * 1024))} MB)` }
  }
  const mime = input.declaredType.toLowerCase().split(";")[0]?.trim() ?? ""
  const rule = MEDIA_TYPES[input.kind][mime]
  if (!rule) return { ok: false, error: "Type de fichier non autorisé" }
  if (!rule.matches(input.bytes)) return { ok: false, error: MISMATCH_ERROR }
  return { ok: true, extension: rule.extension, contentType: mime === "image/jpg" ? "image/jpeg" : mime }
}

export async function checkMediaFile(file: File, kind: MediaKind, maxBytes: number): Promise<MediaVerdict> {
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer())
  return assessMediaUpload({ kind, declaredType: file.type, size: file.size, bytes, maxBytes })
}

export async function rejectUnsafeUpload(file: File): Promise<string | null> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const verdict = assessDocumentUpload({
    authenticated: true,
    hasCreatePermission: true,
    filename: file.name,
    declaredType: file.type,
    size: file.size,
    bytes,
  })
  return "error" in verdict ? verdict.error : null
}
