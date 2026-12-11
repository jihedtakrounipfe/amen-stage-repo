/**
 * Système de rate limiting pour les uploads et autres opérations
 * Utilise un Map en mémoire pour stocker les compteurs (peut être remplacé par Redis en production)
 */
import { logSecurityEvent } from "./security-events"

interface RateLimitEntry {
  count: number
  resetAt: number
  notified?: boolean
}

// Map pour stocker les compteurs (userId -> entry)
const rateLimitStore = new Map<string, RateLimitEntry>()
export const RATE_LIMIT_MAX_KEYS = 10_000

// Nettoyer les entrées expirées toutes les 5 minutes
if (typeof setInterval !== "undefined") {
  const timer = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetAt < now) {
        rateLimitStore.delete(key)
      }
    }
  }, 5 * 60 * 1000) as unknown as { unref?: () => void }
  timer?.unref?.()
}

export interface RateLimitOptions {
  maxRequests: number // Nombre maximum de requêtes
  windowMs: number // Fenêtre de temps en millisecondes
  userId: string // ID de l'utilisateur
  operation: string // Type d'opération (ex: "upload", "download")
  route?: string // Chemin journalisé en cas de dépassement
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: number
  error?: string
}

/**
 * Vérifie si une opération est autorisée selon les limites de taux
 * @param options Options de rate limiting
 * @returns Résultat avec allowed, remaining, resetAt
 */
export function checkRateLimit(options: RateLimitOptions): RateLimitResult {
  const { maxRequests, windowMs, userId, operation } = options
  const key = `${userId}:${operation}`
  const now = Date.now()

  const entry = rateLimitStore.get(key)

  // Si pas d'entrée ou si la fenêtre est expirée, créer une nouvelle entrée
  if (!entry || entry.resetAt < now) {
    const newEntry: RateLimitEntry = {
      count: 1,
      resetAt: now + windowMs,
    }
    rateLimitStore.delete(key)
    rateLimitStore.set(key, newEntry)
    while (rateLimitStore.size > RATE_LIMIT_MAX_KEYS) {
      const oldest = rateLimitStore.keys().next().value
      if (oldest === undefined) break
      rateLimitStore.delete(oldest)
    }
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetAt: newEntry.resetAt,
    }
  }

  // Vérifier si la limite est atteinte
  if (entry.count >= maxRequests) {
    const secondsUntilReset = Math.ceil((entry.resetAt - now) / 1000)
    // Un seul événement par fenêtre : les répétitions sont agrégées par la détection d'anomalies.
    if (!entry.notified) {
      entry.notified = true
      logSecurityEvent({
        event: "rate_limit.exceeded",
        outcome: "blocked",
        reason: operation,
        userId,
        count: entry.count,
        threshold: maxRequests,
        window_s: Math.round(windowMs / 1000),
        route: options.route,
      })
    }
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
      error: `Limite de taux atteinte. Réessayez dans ${secondsUntilReset} seconde${secondsUntilReset > 1 ? "s" : ""}.`,
    }
  }

  // Incrémenter le compteur
  entry.count++
  rateLimitStore.set(key, entry)

  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetAt: entry.resetAt,
  }
}

/**
 * Rate limiting pour les uploads de documents
 * Par défaut: 10 uploads par minute
 */
export function checkUploadRateLimit(userId: string): RateLimitResult {
  return checkRateLimit({
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    userId,
    operation: "upload",
  })
}

/**
 * Réinitialise le compteur pour un utilisateur et une opération
 * Utile pour les tests ou en cas d'erreur
 */
export function resetRateLimit(userId: string, operation: string): void {
  const key = `${userId}:${operation}`
  rateLimitStore.delete(key)
}

export function rateLimitStoreSize(): number {
  return rateLimitStore.size
}
