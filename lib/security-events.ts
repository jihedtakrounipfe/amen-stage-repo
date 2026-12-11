/**
 * Journal des événements de sécurité : une ligne JSON par événement sur stdout (console.log),
 * consommée par Loki/Grafana. Compatible runtime Edge et Node (aucun import node:*).
 * Jamais d'e-mail, IP, jeton, cookie ou secret en clair : les identifiants sont pseudonymisés
 * par HMAC-SHA-256 tronqué (sel : SECURITY_LOG_SALT).
 */
import { redactString } from "./log-redaction"
import { hmacSha256Hex } from "./security-hash"
import { createAnomalyDetector, type AnomalyDetection, type AnomalyDetector } from "./security-anomaly"

export type SecurityEventName =
  | "auth.login_success"
  | "auth.login_failure"
  | "auth.login_throttled"
  | "auth.logout"
  | "auth.session_invalid"
  | "authz.denied"
  | "share.token_invalid"
  | "share.token_expired"
  | "share.access_granted"
  | "document.download"
  | "document.download_denied"
  | "rate_limit.exceeded"
  | "security.anomaly_detected"
  | "cron.auth_failure"

export type SecurityLevel = "info" | "warn" | "error"
export type SecurityOutcome = "success" | "failure" | "denied" | "blocked"

export type SecurityEventInput = {
  event: SecurityEventName
  outcome: SecurityOutcome
  level?: SecurityLevel
  /** Chemin, URL ou Request : seul le chemin normalisé est conservé. */
  route?: string | URL | Request
  /** IP en clair : hachée avant écriture. */
  ip?: string | null
  /** Identifiant utilisateur en clair : haché avant écriture. */
  userId?: string | null
  /** Identifiant de compte saisi (e-mail) : haché avant écriture, jamais en clair. */
  account?: string | null
  /** Jeton ou identifiant de ressource : haché avant écriture. */
  resource?: string | null
  role?: string | null
  reason?: string
  count?: number
  provider?: string
  method?: string
  status?: number
  scope?: string
  rule?: string
  threshold?: number
  window_s?: number
}

export type SecurityEventRecord = {
  ts: string
  level: SecurityLevel
  logger: "security"
  event: SecurityEventName
  outcome: SecurityOutcome
  route?: string
  ip_hash?: string
  user_ref?: string
  account_ref?: string
  resource_ref?: string
  role: string
  reason?: string
  count?: number
  provider?: string
  method?: string
  status?: number
  scope?: string
  rule?: string
  threshold?: number
  window_s?: number
  env?: string
}

const DEFAULT_LEVEL: Record<SecurityOutcome, SecurityLevel> = {
  success: "info",
  failure: "warn",
  denied: "warn",
  blocked: "warn",
}

const HASH_LENGTH = 16
/** Sel uniquement sous NODE_ENV=test si SECURITY_LOG_SALT est absent. Jamais en runtime applicatif. */
const TEST_ONLY_SALT = "test-security-log-salt-do-not-use-in-prod"

function readEnv(name: string): string | undefined {
  try {
    return typeof process !== "undefined" ? process.env?.[name] : undefined
  } catch {
    return undefined
  }
}

/**
 * Sel HMAC obligatoire : SECURITY_LOG_SALT hors test.
 * Pas de constante publique ni de repli sur AUTH_SECRET (évite les IP IPv4 bruteforçables).
 * Sous NODE_ENV=test uniquement : sel de test explicite si la variable est absente.
 */
export function securityLogSalt(): string {
  const explicit = readEnv("SECURITY_LOG_SALT")?.trim()
  if (explicit) return explicit
  if (readEnv("NODE_ENV") === "test") return TEST_ONLY_SALT
  throw new Error("SECURITY_LOG_SALT is required")
}

function salt(): string {
  return securityLogSalt()
}

/** Pseudonyme stable et non réversible (HMAC-SHA-256 tronqué à 64 bits). */
export function hashIdentifier(value: string | null | undefined, kind: "ip" | "user" | "account" | "resource"): string | undefined {
  if (typeof value !== "string") return undefined
  let normalized = value.trim()
  if (!normalized) return undefined
  if (kind === "ip") normalized = normalized.toLowerCase().replace(/^::ffff:/, "")
  if (kind === "account") normalized = normalized.toLowerCase()
  return hmacSha256Hex(salt(), `${kind}:${normalized}`).slice(0, HASH_LENGTH)
}

export const hashIp = (ip: string | null | undefined) => hashIdentifier(ip, "ip")
export const hashUserId = (id: string | null | undefined) => hashIdentifier(id, "user")

/** Première IP de x-forwarded-for / x-real-ip (en-têtes posés par Vercel ou le proxy). */
export function requestIp(request?: { headers?: { get?(name: string): string | null } } | null): string {
  const header = request?.headers?.get?.("x-forwarded-for") ?? request?.headers?.get?.("x-real-ip") ?? ""
  return header.split(",")[0]?.trim() ?? ""
}

const TOKEN_PARENTS = new Set(["share", "partage", "access", "acces", "unlock", "client-access", "s", "t"])

function normalizeSegment(segment: string, previous: string): string {
  if (!segment) return segment
  if (TOKEN_PARENTS.has(previous.toLowerCase()) && segment.length >= 8 && !segment.startsWith("[")) return ":token"
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)) return ":id"
  if (/^c[a-z0-9]{20,32}$/.test(segment)) return ":id"
  if (/^[0-9]{6,}$/.test(segment)) return ":id"
  if (segment.length >= 24 && /^[A-Za-z0-9_-]+$/.test(segment) && /\d/.test(segment)) return ":token"
  if (segment.includes("@")) return ":redacted"
  return segment
}

/** Chemin sans query string ni fragment ; identifiants et jetons remplacés par :id / :token. */
export function normalizeRoute(input: string | URL | Request | undefined | null): string | undefined {
  if (!input) return undefined
  let path: string
  try {
    if (typeof input === "string") path = input
    else if (typeof URL !== "undefined" && input instanceof URL) path = input.pathname
    else path = new URL((input as Request).url).pathname
  } catch {
    return undefined
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname
    } catch {
      return undefined
    }
  }
  path = path.split(/[?#]/)[0] ?? ""
  try {
    path = decodeURIComponent(path)
  } catch {
    // chemin non décodable : conservé tel quel puis masqué
  }
  const segments = path.split("/")
  const normalized = segments.map((segment, index) => normalizeSegment(segment, index > 0 ? segments[index - 1] : ""))
  return redactString(normalized.join("/")).slice(0, 200) || "/"
}

function shortCode(value: string | undefined, max = 64): string | undefined {
  if (!value) return undefined
  const cleaned = redactString(String(value)).replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, max)
  return cleaned || undefined
}

function normalizeRole(role: string | null | undefined): string {
  if (!role) return "anonymous"
  const cleaned = String(role).toUpperCase().replace(/[^A-Z_]/g, "").slice(0, 24)
  return cleaned || "unknown"
}

function nonNegativeInt(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined
  return Math.max(0, Math.floor(value))
}

export function buildSecurityEvent(input: SecurityEventInput, now: Date = new Date()): SecurityEventRecord {
  const record: SecurityEventRecord = {
    ts: now.toISOString(),
    level: input.level ?? DEFAULT_LEVEL[input.outcome] ?? "info",
    logger: "security",
    event: input.event,
    outcome: input.outcome,
    role: normalizeRole(input.role),
  }
  const route = normalizeRoute(input.route)
  if (route) record.route = route
  const ipHash = hashIp(input.ip ?? undefined)
  if (ipHash) record.ip_hash = ipHash
  const userRef = hashUserId(input.userId ?? undefined)
  if (userRef) record.user_ref = userRef
  const accountRef = hashIdentifier(input.account ?? undefined, "account")
  if (accountRef) record.account_ref = accountRef
  const resourceRef = hashIdentifier(input.resource ?? undefined, "resource")
  if (resourceRef) record.resource_ref = resourceRef
  const reason = shortCode(input.reason)
  if (reason) record.reason = reason
  const count = nonNegativeInt(input.count)
  if (count !== undefined) record.count = count
  const provider = shortCode(input.provider, 32)
  if (provider) record.provider = provider
  const method = shortCode(input.method?.toUpperCase(), 10)
  if (method) record.method = method
  const status = nonNegativeInt(input.status)
  if (status !== undefined) record.status = status
  const scope = shortCode(input.scope, 16)
  if (scope) record.scope = scope
  const rule = shortCode(input.rule)
  if (rule) record.rule = rule
  const threshold = nonNegativeInt(input.threshold)
  if (threshold !== undefined) record.threshold = threshold
  const windowS = nonNegativeInt(input.window_s)
  if (windowS !== undefined) record.window_s = windowS
  const env = shortCode(readEnv("NODE_ENV"), 16)
  if (env) record.env = env
  return record
}

/** Sérialisation sur une seule ligne (JSON.stringify échappe déjà les sauts de ligne). */
export function formatSecurityEvent(record: SecurityEventRecord): string {
  return JSON.stringify(record)
}

type Sink = (line: string, record: SecurityEventRecord) => void

const defaultSink: Sink = (line) => {
  console.log(line)
}

let sink: Sink = defaultSink
let detector: AnomalyDetector = createAnomalyDetector()

/** Tests : remplace la sortie standard et/ou le détecteur. */
export function setSecurityEventSink(next: Sink | null) {
  sink = next ?? defaultSink
}

export function setAnomalyDetector(next: AnomalyDetector | null) {
  detector = next ?? createAnomalyDetector()
}

function write(record: SecurityEventRecord) {
  try {
    sink(formatSecurityEvent(record), record)
  } catch {
    // la journalisation ne doit jamais casser la requête
  }
}

function anomalyRecord(detection: AnomalyDetection, source: SecurityEventRecord): SecurityEventRecord {
  const record: SecurityEventRecord = {
    ts: source.ts,
    level: detection.rule === "cron_auth_failures" ? "error" : "warn",
    logger: "security",
    event: "security.anomaly_detected",
    outcome: "failure",
    role: source.role,
    reason: detection.rule,
    rule: detection.rule,
    scope: detection.scope,
    count: detection.count,
    threshold: detection.threshold,
    window_s: detection.window_s,
  }
  if (source.route) record.route = source.route
  if (detection.scope === "ip") record.ip_hash = detection.key
  if (detection.scope === "account") record.account_ref = detection.key
  if (detection.scope === "user") {
    if (source.user_ref === detection.key) record.user_ref = detection.key
    else record.ip_hash = detection.key
  }
  if (source.env) record.env = source.env
  return record
}

/** Écrit l'événement puis, si une rafale est détectée, un événement security.anomaly_detected. Ne lève jamais. */
export function logSecurityEvent(input: SecurityEventInput): SecurityEventRecord | null {
  let record: SecurityEventRecord
  try {
    record = buildSecurityEvent(input)
  } catch {
    return null
  }
  write(record)
  if (record.event !== "security.anomaly_detected") {
    try {
      for (const detection of detector.observe(record)) write(anomalyRecord(detection, record))
    } catch {
      // détection best effort
    }
  }
  return record
}
