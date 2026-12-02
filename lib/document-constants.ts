/**
 * Constantes centralisées pour la gestion des documents
 */

// Taille maximale d'un fichier (10MB)
export const MAX_FILE_SIZE = 10 * 1024 * 1024

// Taille par défaut de pagination
export const DEFAULT_PAGE_SIZE = 20

// Profondeur maximale des dossiers
export const MAX_FOLDER_DEPTH = 10

// Durée d'expiration des URLs signées (1 heure en secondes)
export const BLOB_URL_EXPIRY = 3600

// Types MIME autorisés (liste blanche)
export const ALLOWED_MIME_TYPES = [
  // Images
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  // Documents PDF
  "application/pdf",
  // Documents Microsoft Office
  "application/msword", // .doc
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/vnd.ms-excel", // .xls
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/vnd.ms-powerpoint", // .ppt
  "application/vnd.openxmlformats-officedocument.presentationml.presentation", // .pptx
  // Documents OpenOffice/LibreOffice
  "application/vnd.oasis.opendocument.text", // .odt
  "application/vnd.oasis.opendocument.spreadsheet", // .ods
  "application/vnd.oasis.opendocument.presentation", // .odp
  // Fichiers texte
  "text/plain",
  "text/csv",
  // Archives
  "application/zip",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
]

// Extensions de fichiers autorisées (pour validation supplémentaire)
export const ALLOWED_FILE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".odt",
  ".ods",
  ".odp",
  ".txt",
  ".csv",
  ".zip",
  ".rar",
  ".7z",
]

/**
 * Vérifie si un type MIME est autorisé
 */
export function isAllowedMimeType(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.includes(mimeType.toLowerCase())
}

/**
 * Vérifie si une extension de fichier est autorisée
 */
export function isAllowedFileExtension(filename: string): boolean {
  const extension = filename.toLowerCase().substring(filename.lastIndexOf("."))
  return ALLOWED_FILE_EXTENSIONS.includes(extension)
}

/**
 * Valide un fichier (taille et type MIME)
 */
export function validateFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `Le fichier est trop volumineux. Taille maximale: ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
    }
  }

  if (!isAllowedMimeType(file.type)) {
    return {
      valid: false,
      error: `Type de fichier non autorisé. Types acceptés: Images, PDF, Documents Office, Archives`,
    }
  }

  if (!isAllowedFileExtension(file.name)) {
    return {
      valid: false,
      error: `Extension de fichier non autorisée. Extensions acceptées: ${ALLOWED_FILE_EXTENSIONS.join(", ")}`,
    }
  }

  return { valid: true }
}


