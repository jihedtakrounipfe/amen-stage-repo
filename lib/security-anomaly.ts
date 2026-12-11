/**
 * Détection de rafales d'événements de sécurité, en mémoire et par instance.
 * - fenêtre glissante : on ne garde que les `threshold` derniers horodatages par clé ;
 * - mémoire bornée : au plus `maxKeysPerRule` clés par règle, éviction LRU puis TTL ;
 * - anti-spam : une seule détection par clé et par fenêtre.
 * Aucun import node:* : utilisable dans le middleware (Edge) comme dans les routes Node.
 */

export type AnomalyScope = "ip" | "account" | "user" | "global"

export type ObservedEvent = {
  event: string
  ip_hash?: string
  user_ref?: string
  account_ref?: string
}

export type AnomalyRule = {
  name: string
  events: readonly string[]
  scope: AnomalyScope
  threshold: number
  windowMs: number
}

export type AnomalyDetection = {
  rule: string
  scope: AnomalyScope
  key: string
  count: number
  threshold: number
  window_s: number
}

const MINUTE = 60_000

export const DEFAULT_ANOMALY_RULES: readonly AnomalyRule[] = [
  { name: "auth_failures_ip", events: ["auth.login_failure", "auth.login_throttled"], scope: "ip", threshold: 10, windowMs: 5 * MINUTE },
  { name: "auth_failures_account", events: ["auth.login_failure"], scope: "account", threshold: 5, windowMs: 15 * MINUTE },
  { name: "authz_denied_burst", events: ["authz.denied", "document.download_denied"], scope: "ip", threshold: 20, windowMs: 5 * MINUTE },
  { name: "authz_denied_user", events: ["authz.denied", "document.download_denied"], scope: "user", threshold: 15, windowMs: 5 * MINUTE },
  { name: "share_token_enumeration", events: ["share.token_invalid", "share.token_expired"], scope: "ip", threshold: 10, windowMs: 5 * MINUTE },
  { name: "share_token_enumeration_global", events: ["share.token_invalid"], scope: "global", threshold: 50, windowMs: 5 * MINUTE },
  { name: "session_invalid_burst", events: ["auth.session_invalid"], scope: "ip", threshold: 20, windowMs: 5 * MINUTE },
  { name: "rate_limit_repeat", events: ["rate_limit.exceeded"], scope: "user", threshold: 5, windowMs: 10 * MINUTE },
  { name: "cron_auth_failures", events: ["cron.auth_failure"], scope: "global", threshold: 3, windowMs: 15 * MINUTE },
]

type Entry = { stamps: number[]; lastSeen: number; alertedUntil: number }

export type AnomalyDetectorOptions = {
  rules?: readonly AnomalyRule[]
  maxKeysPerRule?: number
  now?: () => number
}

export type AnomalyDetector = {
  observe(event: ObservedEvent): AnomalyDetection[]
  size(): number
  reset(): void
}

function keyFor(scope: AnomalyScope, event: ObservedEvent): string | undefined {
  switch (scope) {
    case "ip":
      return event.ip_hash || undefined
    case "account":
      return event.account_ref || undefined
    case "user":
      return event.user_ref || event.ip_hash || undefined
    case "global":
      return "global"
  }
}

export function createAnomalyDetector(options: AnomalyDetectorOptions = {}): AnomalyDetector {
  const rules = options.rules ?? DEFAULT_ANOMALY_RULES
  const maxKeys = Math.max(1, options.maxKeysPerRule ?? 5000)
  const now = options.now ?? (() => Date.now())
  const stores = new Map<string, Map<string, Entry>>(rules.map((rule) => [rule.name, new Map()]))
  let operations = 0

  function sweep(rule: AnomalyRule, store: Map<string, Entry>, at: number, budget: number) {
    let scanned = 0
    for (const [key, entry] of store) {
      if (scanned >= budget) break
      scanned += 1
      if (at - entry.lastSeen > rule.windowMs && at >= entry.alertedUntil) store.delete(key)
      else break
    }
  }

  return {
    observe(event) {
      const detections: AnomalyDetection[] = []
      const at = now()
      operations += 1
      for (const rule of rules) {
        if (!rule.events.includes(event.event)) continue
        const key = keyFor(rule.scope, event)
        if (!key) continue
        const store = stores.get(rule.name)!
        sweep(rule, store, at, operations % 64 === 0 ? 256 : 4)

        let entry = store.get(key)
        if (entry) store.delete(key)
        else entry = { stamps: [], lastSeen: at, alertedUntil: 0 }
        entry.stamps = entry.stamps.filter((stamp) => at - stamp < rule.windowMs)
        entry.stamps.push(at)
        if (entry.stamps.length > rule.threshold) entry.stamps.splice(0, entry.stamps.length - rule.threshold)
        entry.lastSeen = at
        store.set(key, entry)
        while (store.size > maxKeys) {
          const oldest = store.keys().next().value
          if (oldest === undefined) break
          store.delete(oldest)
        }

        if (entry.stamps.length >= rule.threshold && at >= entry.alertedUntil) {
          entry.alertedUntil = at + rule.windowMs
          detections.push({
            rule: rule.name,
            scope: rule.scope,
            key,
            count: entry.stamps.length,
            threshold: rule.threshold,
            window_s: Math.round(rule.windowMs / 1000),
          })
        }
      }
      return detections
    },
    size() {
      let total = 0
      for (const store of stores.values()) total += store.size
      return total
    },
    reset() {
      for (const store of stores.values()) store.clear()
      operations = 0
    },
  }
}
