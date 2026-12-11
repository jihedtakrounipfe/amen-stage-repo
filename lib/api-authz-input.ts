const INTERNAL_MARKERS = [
  /prisma/i,
  /invalid `/i,
  /\binvocation\b/i,
  /mysql/i,
  /econn|enotfound|etimedout|socket hang up|fetch failed/i,
  /node_modules/i,
  /\bat .+:\d+:\d+/,
  /unique constraint|foreign key|constraint failed/i,
  /\bselect\b.+\bfrom\b/i,
  /next_redirect|next_not_found/i,
  /api[_ -]?key|token|secret|password|authorization/i,
  /stack|typeerror|referenceerror|syntaxerror|cannot read propert/i,
]

/**
 * Les messages métier rédigés par l'application (courts, sur une ligne) restent lisibles ;
 * tout ce qui ressemble à une erreur de base, de réseau, de pile ou de configuration est remplacé.
 */
export function safeErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback
  const message = error.message.trim()
  if (!message || message.length > 200 || /[\r\n]/.test(message)) return fallback
  if (INTERNAL_MARKERS.some((pattern) => pattern.test(message))) return fallback
  return message
}

export function isMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function isPlausibleEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 191 && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(value.trim())
}

export function optionalText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

/**
 * Les clés de test Turnstile valident toute réponse. L'en-tête Host / X-Forwarded-Host
 * est fourni par le client : il ne doit jamais choisir ces clés hors développement.
 */
export function turnstileSecretFor(input: {
  host: string
  nodeEnv: string | undefined
  configured: string | undefined
  localTestSecret: string
}): string | undefined {
  const hostname = input.host.split(":")[0]?.toLowerCase() ?? ""
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname.endsWith(".localhost")
  if (local && input.nodeEnv !== "production") return input.localTestSecret
  return input.configured?.trim() ? input.configured : undefined
}

/** Jetons d'accès client : 32 octets aléatoires en base64url (43 caractères). */
export function isClientAccessTokenShape(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(value)
}
