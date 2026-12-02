/**
 * Système de rate limiting pour les uploads et autres opérations
 * Utilise un Map en mémoire pour stocker les compteurs (peut être remplacé par Redis en production)
 */

interface RateLimitEntry {
  count: number
  resetAt: number
}

// Map pour stocker les compteurs (userId -> entry)
const rateLimitStore = new Map<string, RateLimitEntry>()

// Nettoyer les entrées expirées toutes les 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetAt < now) {
        rateLimitStore.delete(key)
      }
    }
  }, 5 * 60 * 1000) // 5 minutes
}

export interface RateLimitOptions {
  maxRequests: number // Nombre maximum de requêtes
  windowMs: number // Fenêtre de temps en millisecondes
  userId: string // ID de l'utilisateur
  operation: string // Type d'opération (ex: "upload", "download")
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
    rateLimitStore.set(key, newEntry)
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetAt: newEntry.resetAt,
    }
  }

  // Vérifier si la limite est atteinte
  if (entry.count >= maxRequests) {
    const secondsUntilReset = Math.ceil((entry.resetAt - now) / 1000)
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


