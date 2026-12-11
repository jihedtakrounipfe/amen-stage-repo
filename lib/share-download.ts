import { contentDispositionHeader } from "./document-download-access"

export type ShareDownloadAccess = {
  found: boolean
  isPublic: boolean
  hasPassword: boolean
  unlocked: boolean
  expiresAt: Date | null
  downloadLimit: number | null
  downloadCount: number
  hasFile: boolean
}

/**
 * Le lien public valide est l'autorisation applicative.
 * Un document PRIVATE reste téléchargeable par ce lien : le partage a été créé pour ça.
 * L'URL de stockage n'est jamais renvoyée au client ; le fichier est proxifié.
 *
 * Attention : si l'objet sous-jacent est encore sur un Blob *public*, ce proxy
 * n'empêche pas un tiers qui connaît l'URL Vercel de le lire directement.
 */
export function decideShareDownload(access: ShareDownloadAccess, now = new Date()): "allow" | "deny" {
  if (!access.found || !access.isPublic || !access.hasFile) return "deny"
  if (access.hasPassword && !access.unlocked) return "deny"
  if (access.expiresAt && access.expiresAt.getTime() <= now.getTime()) return "deny"
  if (access.downloadLimit != null && access.downloadCount >= access.downloadLimit) return "deny"
  return "allow"
}

export function shareDownloadConsumesQuota(method: string): boolean {
  return method.toUpperCase() === "POST"
}

export function shareContentDisposition(filename: string, method: string): string {
  return contentDispositionHeader(shareDisplayMode(method), filename)
}

export function shareDisplayMode(method: string): "inline" | "attachment" {
  return shareDownloadConsumesQuota(method) ? "attachment" : "inline"
}
