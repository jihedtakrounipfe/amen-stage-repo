/**
 * Système de monitoring et métriques pour les opérations critiques
 */
import { isSensitiveKey, redactString, REDACTED } from "./log-redaction"

interface Metric {
  name: string
  value: number
  timestamp: number
  tags?: Record<string, string>
}

/** Les tags peuvent recevoir des messages d'erreur : clés et motifs sensibles masqués, valeurs bornées. */
function safeTags(tags?: Record<string, string>): Record<string, string> | undefined {
  if (!tags) return undefined
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(tags).slice(0, 20)) {
    out[key.slice(0, 64)] = isSensitiveKey(key) ? REDACTED : redactString(String(value ?? "")).slice(0, 120)
  }
  return out
}

// Stockage en mémoire des métriques (peut être remplacé par un service externe)
const metrics: Metric[] = []
const MAX_METRICS = 1000 // Limiter le nombre de métriques en mémoire

/**
 * Enregistre une métrique
 */
export function recordMetric(
  name: string,
  value: number,
  tags?: Record<string, string>
): void {
  metrics.push({
    name,
    value,
    timestamp: Date.now(),
    tags: safeTags(tags),
  })

  // Limiter le nombre de métriques en mémoire
  if (metrics.length > MAX_METRICS) {
    metrics.shift()
  }
}

/**
 * Mesure le temps d'exécution d'une fonction
 */
export async function measureExecutionTime<T>(
  name: string,
  fn: () => Promise<T>,
  tags?: Record<string, string>
): Promise<T> {
  const start = Date.now()
  try {
    const result = await fn()
    const duration = Date.now() - start
    recordMetric(`${name}.duration`, duration, { ...tags, status: "success" })
    recordMetric(`${name}.count`, 1, { ...tags, status: "success" })
    return result
  } catch (error) {
    const duration = Date.now() - start
    recordMetric(`${name}.duration`, duration, { ...tags, status: "error" })
    recordMetric(`${name}.count`, 1, { ...tags, status: "error" })
    recordMetric(`${name}.errors`, 1, tags)
    throw error
  }
}

/**
 * Enregistre la taille d'un fichier uploadé
 */
export function recordFileUpload(size: number, mimeType?: string): void {
  recordMetric("file.upload.size", size, { mimeType: mimeType || "unknown" })
  recordMetric("file.upload.count", 1, { mimeType: mimeType || "unknown" })
}

/**
 * Enregistre une erreur
 */
export function recordError(
  operation: string,
  errorType: string,
  tags?: Record<string, string>
): void {
  recordMetric(`${operation}.errors`, 1, { ...tags, errorType })
}

/**
 * Récupère les métriques récentes
 */
export function getMetrics(name?: string, since?: number): Metric[] {
  const cutoff = since || Date.now() - 60 * 60 * 1000 // Dernière heure par défaut
  return metrics.filter(
    m => (!name || m.name === name) && m.timestamp >= cutoff
  )
}

/**
 * Récupère les statistiques agrégées
 */
export function getStats(name: string, since?: number): {
  count: number
  sum: number
  avg: number
  min: number
  max: number
} {
  const relevantMetrics = getMetrics(name, since)
  if (relevantMetrics.length === 0) {
    return { count: 0, sum: 0, avg: 0, min: 0, max: 0 }
  }

  const values = relevantMetrics.map(m => m.value)
  return {
    count: values.length,
    sum: values.reduce((a, b) => a + b, 0),
    avg: values.reduce((a, b) => a + b, 0) / values.length,
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

/**
 * Nettoie les métriques anciennes
 */
export function cleanOldMetrics(maxAge: number = 24 * 60 * 60 * 1000): void {
  const cutoff = Date.now() - maxAge
  const index = metrics.findIndex(m => m.timestamp >= cutoff)
  if (index > 0) {
    metrics.splice(0, index)
  }
}

// Nettoyer les métriques anciennes toutes les heures
if (typeof setInterval !== "undefined") {
  const timer = setInterval(() => cleanOldMetrics(), 60 * 60 * 1000) as unknown as { unref?: () => void }
  timer?.unref?.()
}


