const CONTROL_CHARS = /[\u0000-\u001f\u007f]/

/**
 * Chemin de redirection interne sûr (callbackUrl, next, returnTo).
 * Refuse les URL absolues, « //hote », « /\hote », les schémas et les caractères de contrôle
 * (les navigateurs suppriment tabulations et retours à la ligne avant d'analyser l'URL).
 */
export function safeInternalPath(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback
  const raw = value.trim()
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || CONTROL_CHARS.test(raw)) return fallback
  try {
    const base = "http://internal.invalid"
    const resolved = new URL(raw, base)
    if (resolved.origin !== base) return fallback
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return fallback
  }
}

function cleanSegment(segment: string): string {
  return segment
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
}

/**
 * Nom de fichier fourni par le client réduit à son dernier segment :
 * plus de séparateurs, de « .. » ni de caractères de contrôle.
 */
export function safeUploadFilename(name: unknown, fallback = "fichier"): string {
  const raw = String(name ?? "")
  const last = raw.split(/[\\/]/).pop() ?? ""
  const cleaned = cleanSegment(last).replace(/^\.+/, "").slice(0, 180)
  return cleaned || fallback
}

/**
 * Clé Blob construite à partir d'un préfixe serveur et d'un nom éventuellement composé (« dossier/nom.pdf »).
 * Les segments vides, « . » et « .. » sont supprimés : la clé reste toujours sous le préfixe.
 */
export function safeBlobPath(prefix: string | undefined, filename: string): string {
  const segments = (value: string) =>
    value
      .split(/[\\/]+/)
      .map(cleanSegment)
      .filter((segment) => segment && segment !== "." && segment !== "..")
  const nameParts = segments(filename)
  const last = nameParts.pop()
  const file = safeUploadFilename(last ?? "")
  return [...segments(prefix ?? ""), ...nameParts, file].join("/")
}
