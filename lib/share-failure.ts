import { safeErrorSummary } from "./log-redaction"
import { logSecurityEvent, requestIp } from "./security-events"

/** Ligne JSON d'échec d'opération de partage : nom et code d'erreur seulement, jamais le message. */
export function shareFailureLog(action: string, error: unknown): string {
  return JSON.stringify({
    ts: new Date().toISOString(),
    level: "error",
    logger: "share",
    event: "share.operation_failed",
    action: String(action).replace(/[^A-Za-z0-9 _.-]/g, "_").slice(0, 48),
    ...safeErrorSummary(error),
  })
}

export type ShareTokenFailure = "not_found" | "expired" | "inactive" | "limit_reached" | "password_required" | "bad_password" | "locked"

type RequestLike = { url?: string; method?: string; headers?: { get?(name: string): string | null } } | null | undefined

/** Jeton de partage refusé : share.token_expired si expiré, share.token_invalid sinon. Le jeton est haché. */
export function logShareTokenFailure(input: { reason: ShareTokenFailure; token?: string | null; request?: RequestLike; route?: string }) {
  let route = input.route
  if (!route && input.request?.url) {
    try {
      route = new URL(input.request.url).pathname
    } catch {
      route = undefined
    }
  }
  return logSecurityEvent({
    event: input.reason === "expired" ? "share.token_expired" : "share.token_invalid",
    outcome: "denied",
    reason: input.reason,
    route,
    ip: requestIp(input.request),
    resource: input.token ?? undefined,
    method: input.request?.method,
  })
}
