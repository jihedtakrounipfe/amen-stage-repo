/**
 * Heartbeat JSON sur stdout pour prouver que le logging applicatif alimente Alloy → Loki.
 * Contrat compatible security/logger (ts, level, logger, event, outcome) — labels bornés côté Alloy.
 * Ne modifie pas lib/monitoring.ts ni lib/security-events.ts : à brancher depuis app/api/health.
 */

export const MONITORING_HEARTBEAT_EVENT = "monitoring.heartbeat" as const

export type MonitoringHeartbeatRecord = {
  ts: string
  level: "info"
  logger: "security"
  event: typeof MONITORING_HEARTBEAT_EVENT
  outcome: "success"
  role: "system"
  reason: "heartbeat"
  route: string
  env?: string
}

export function buildMonitoringHeartbeat(
  now: Date = new Date(),
  route = "/api/health",
): MonitoringHeartbeatRecord {
  const record: MonitoringHeartbeatRecord = {
    ts: now.toISOString(),
    level: "info",
    logger: "security",
    event: MONITORING_HEARTBEAT_EVENT,
    outcome: "success",
    role: "system",
    reason: "heartbeat",
    route: String(route || "/api/health").slice(0, 128),
  }
  const env = typeof process !== "undefined" ? process.env?.NODE_ENV : undefined
  if (env) record.env = String(env).slice(0, 16)
  return record
}

export function formatMonitoringHeartbeat(record: MonitoringHeartbeatRecord): string {
  return JSON.stringify(record)
}

/** Écrit une ligne JSON sur stdout. Ne lève jamais. */
export function emitMonitoringHeartbeat(
  now: Date = new Date(),
  route = "/api/health",
): MonitoringHeartbeatRecord {
  const record = buildMonitoringHeartbeat(now, route)
  try {
    console.log(formatMonitoringHeartbeat(record))
  } catch {
    // la journalisation ne doit jamais casser le healthcheck
  }
  return record
}
