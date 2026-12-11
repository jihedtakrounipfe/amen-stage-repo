/**
 * Masquage des données sensibles avant écriture dans les journaux.
 * Compatible runtime Edge et Node (aucun import node:*).
 */

export const REDACTED = "[REDACTED]"

const MAX_DEPTH = 6
const MAX_STRING = 2000
const MAX_KEYS = 50
const MAX_ITEMS = 50

const SENSITIVE_KEY_PARTS = [
  "password",
  "passwd",
  "secret",
  "token",
  "authorization",
  "cookie",
  "apikey",
  "privatekey",
  "credential",
  "email",
  "phone",
  "mobile",
  "iban",
  "cardnumber",
  "cvv",
  "cvc",
  "otp",
  "signature",
  "session",
  "bearer",
  "jwt",
  "forwardedfor",
  "ipaddress",
  "realip",
  "bloburl",
  "downloadurl",
  "signedurl",
]

const SENSITIVE_KEYS_EXACT = new Set(["ip", "pwd", "pin", "pan", "card", "tel", "auth", "sig", "salt"])

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "")
}

export function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key)
  if (!normalized) return false
  if (SENSITIVE_KEYS_EXACT.has(normalized)) return true
  return SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part))
}

function luhnValid(digits: string): boolean {
  let sum = 0
  let double = false
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = digits.charCodeAt(i) - 48
    if (double) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    double = !double
  }
  return sum % 10 === 0
}

const SENSITIVE_QUERY_PARAMS =
  "token|access_token|refresh_token|id_token|client_access_token|code|state|key|api_key|apikey|password|pwd|secret|signature|sig|x-amz-signature|x-amz-credential|x-amz-security-token|email|session|jwt|auth"

const STRING_RULES: Array<[RegExp, string | ((match: string, ...groups: string[]) => string)]> = [
  [/\b(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis|amqp|smtps?):\/\/[^\s/@:]+:[^\s/@]+@/gi, (m) => m.replace(/\/\/[^@]+@/, `//${REDACTED}@`)],
  [/\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{6,}/gi, (_m, scheme: string) => `${scheme} ${REDACTED}`],
  [/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g, "[JWT]"],
  // URLs Vercel Blob (chemin + éventuel jeton de query) : jamais en clair dans les journaux.
  [/\bhttps?:\/\/(?:[a-z0-9.-]+\.)?blob\.vercel-storage\.com\/[^\s"'<>]*/gi, "[BLOB_URL]"],
  [new RegExp(`([?&;#](?:${SENSITIVE_QUERY_PARAMS})=)[^&#\\s"'<>]*`, "gi"), (_m, prefix: string) => `${prefix}${REDACTED}`],
  // Valeurs assignées à des clés sensibles dans du JSON / messages d'erreur (y compris jetons basse entropie).
  [/\b((?:access[_-]?token|refresh[_-]?token|id[_-]?token|client_access_token|api[_-]?key|password|passwd|secret|token)\s*[:=]\s*["']?)[^"',\s}\\&]{4,}/gi, (_m, prefix: string) => `${prefix}${REDACTED}`],
  [/((?:share|partage|access|acces|s|t|unlock)\/)[A-Za-z0-9_-]{16,}/gi, (_m, prefix: string) => `${prefix}[TOKEN]`],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL]"],
  [/\b(?:\d[ -]?){12,18}\d\b/g, (m) => (luhnValid(m.replace(/[ -]/g, "")) ? "[CARD]" : m)],
  [/\b[a-f0-9]{32,}\b/gi, "[HEX]"],
  [/\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{28,}\b/g, "[TOKEN]"],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[IP]"],
  [/\b(?:[a-f0-9]{1,4}:){4,7}[a-f0-9]{1,4}\b/gi, "[IP]"],
  [/\+\d[\d\s().-]{7,}\d/g, "[PHONE]"],
]

/** Masque les motifs sensibles dans une chaîne libre (message d'erreur, URL, etc.). */
export function redactString(input: string): string {
  let output = input.length > MAX_STRING ? `${input.slice(0, MAX_STRING)}…[truncated]` : input
  for (const [pattern, replacement] of STRING_RULES) {
    output = output.replace(pattern, replacement as never)
  }
  return output
}

function errorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === "string" || typeof code === "number") return String(code).slice(0, 32)
  }
  return undefined
}

/** Résumé d'erreur sans message (les messages Prisma contiennent les arguments de requête). */
export function safeErrorSummary(error: unknown): { error_name: string; error_code?: string } {
  const name = error instanceof Error ? error.name : typeof error
  const code = errorCode(error)
  return code ? { error_name: name.slice(0, 64), error_code: code } : { error_name: name.slice(0, 64) }
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function redactInner(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value
  if (typeof value === "string") return redactString(value)
  if (typeof value === "number" || typeof value === "boolean") return value
  if (typeof value === "bigint") return value.toString()
  if (typeof value === "function" || typeof value === "symbol") return undefined
  if (typeof value !== "object") return undefined
  if (seen.has(value)) return "[Circular]"
  if (depth >= MAX_DEPTH) return "[Truncated]"
  seen.add(value)

  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString()
  if (value instanceof Error) {
    const out: Record<string, unknown> = { name: value.name, message: redactString(value.message ?? "") }
    const code = errorCode(value)
    if (code) out.code = code
    return out
  }
  if (typeof URL !== "undefined" && value instanceof URL) {
    if (/\.blob\.vercel-storage\.com$/i.test(value.hostname) || value.hostname === "blob.vercel-storage.com") {
      return "[BLOB_URL]"
    }
    return redactString(value.href)
  }
  if (typeof Headers !== "undefined" && value instanceof Headers) return "[Headers]"
  if (typeof Request !== "undefined" && value instanceof Request) return "[Request]"
  if (typeof Response !== "undefined" && value instanceof Response) return "[Response]"
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) return "[Binary]"
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map((item) => redactInner(item, depth + 1, seen))
    if (value.length > MAX_ITEMS) items.push(`[+${value.length - MAX_ITEMS} items]`)
    return items
  }
  if (value instanceof Map) {
    return redactInner(Object.fromEntries(Array.from(value.entries()).slice(0, MAX_KEYS).map(([k, v]) => [String(k), v])), depth, seen)
  }
  if (value instanceof Set) return redactInner(Array.from(value), depth, seen)
  if (!isPlainObject(value)) {
    const name = (value as { constructor?: { name?: string } }).constructor?.name ?? "Object"
    return `[${name}]`
  }

  const out: Record<string, unknown> = {}
  let count = 0
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (count >= MAX_KEYS) {
      out["[truncated]"] = true
      break
    }
    count += 1
    const safeKey = redactString(key).slice(0, 64)
    out[safeKey] = isSensitiveKey(key) ? REDACTED : redactInner(child, depth + 1, seen)
  }
  return out
}

/** Copie profonde masquée : clés sensibles remplacées, motifs sensibles masqués dans les chaînes. */
export function redact<T = unknown>(value: T): unknown {
  try {
    return redactInner(value, 0, new WeakSet())
  } catch {
    return "[Unserializable]"
  }
}
