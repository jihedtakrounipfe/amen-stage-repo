/**
 * Classes d'erreurs personnalisées pour une meilleure gestion des erreurs
 * et des messages utilisateur clairs
 */

/**
 * Classe de base pour les erreurs de documents
 */
export class DocumentError extends Error {
  constructor(
    message: string,
    public code: string,
    public userMessage: string,
    public statusCode: number = 400
  ) {
    super(message)
    this.name = "DocumentError"
    Object.setPrototypeOf(this, DocumentError.prototype)
  }
}

/**
 * Erreur lors de l'upload d'un document
 */
export class DocumentUploadError extends DocumentError {
  constructor(message: string, userMessage?: string) {
    super(
      message,
      "DOCUMENT_UPLOAD_ERROR",
      userMessage || "Erreur lors de l'upload du document. Veuillez réessayer.",
      500
    )
    this.name = "DocumentUploadError"
  }
}

/**
 * Erreur de validation de fichier
 */
export class DocumentValidationError extends DocumentError {
  constructor(message: string, userMessage?: string) {
    super(
      message,
      "DOCUMENT_VALIDATION_ERROR",
      userMessage || message,
      400
    )
    this.name = "DocumentValidationError"
  }
}

/**
 * Erreur d'accès à un document
 */
export class DocumentAccessError extends DocumentError {
  constructor(message: string = "Accès refusé", userMessage?: string) {
    super(
      message,
      "DOCUMENT_ACCESS_ERROR",
      userMessage || "Vous n'avez pas accès à ce document.",
      403
    )
    this.name = "DocumentAccessError"
  }
}

/**
 * Classe de base pour les erreurs de dossiers
 */
export class FolderError extends Error {
  constructor(
    message: string,
    public code: string,
    public userMessage: string,
    public statusCode: number = 400
  ) {
    super(message)
    this.name = "FolderError"
    Object.setPrototypeOf(this, FolderError.prototype)
  }
}

/**
 * Erreur lors de la création/modification d'un dossier
 */
export class FolderOperationError extends FolderError {
  constructor(message: string, userMessage?: string) {
    super(
      message,
      "FOLDER_OPERATION_ERROR",
      userMessage || "Erreur lors de l'opération sur le dossier. Veuillez réessayer.",
      500
    )
    this.name = "FolderOperationError"
  }
}

/**
 * Erreur d'accès à un dossier
 */
export class FolderAccessError extends FolderError {
  constructor(message: string = "Accès refusé", userMessage?: string) {
    super(
      message,
      "FOLDER_ACCESS_ERROR",
      userMessage || "Vous n'avez pas accès à ce dossier.",
      403
    )
    this.name = "FolderAccessError"
  }
}

/**
 * Classe de base pour les erreurs Blob Storage
 */
export class BlobError extends Error {
  constructor(
    message: string,
    public code: string,
    public userMessage: string,
    public statusCode: number = 500
  ) {
    super(message)
    this.name = "BlobError"
    Object.setPrototypeOf(this, BlobError.prototype)
  }
}

/**
 * Erreur lors d'un upload vers Blob Storage
 */
export class BlobUploadError extends BlobError {
  constructor(message: string, userMessage?: string) {
    super(
      message,
      "BLOB_UPLOAD_ERROR",
      userMessage || "Erreur lors de l'upload du fichier. Veuillez réessayer.",
      500
    )
    this.name = "BlobUploadError"
  }
}

/**
 * Erreur lors d'une suppression dans Blob Storage
 */
export class BlobDeleteError extends BlobError {
  constructor(message: string, userMessage?: string) {
    super(
      message,
      "BLOB_DELETE_ERROR",
      userMessage || "Erreur lors de la suppression du fichier. Veuillez réessayer.",
      500
    )
    this.name = "BlobDeleteError"
  }
}

/**
 * Convertit une erreur en message utilisateur compréhensible
 */
export function getUserFriendlyMessage(error: any): string {
  // Si c'est une de nos erreurs personnalisées, utiliser le message utilisateur
  if (error instanceof DocumentError || error instanceof FolderError || error instanceof BlobError) {
    return error.userMessage
  }

  // Messages d'erreur génériques pour les erreurs communes
  const errorMessage = (error?.message || String(error)).toLowerCase()

  if (errorMessage.includes("network") || errorMessage.includes("fetch")) {
    return "Erreur de connexion réseau. Vérifiez votre connexion internet et réessayez."
  }

  if (errorMessage.includes("timeout")) {
    return "L'opération a pris trop de temps. Veuillez réessayer."
  }

  if (errorMessage.includes("permission") || errorMessage.includes("forbidden")) {
    return "Vous n'avez pas la permission d'effectuer cette action."
  }

  if (errorMessage.includes("not found") || errorMessage.includes("404")) {
    return "L'élément demandé est introuvable."
  }

  if (errorMessage.includes("validation") || errorMessage.includes("invalid")) {
    return "Les données fournies sont invalides. Veuillez vérifier et réessayer."
  }

  // Message par défaut
  return "Une erreur est survenue. Veuillez réessayer ou contacter le support si le problème persiste."
}


