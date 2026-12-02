/**
 * Système de retry automatique avec backoff exponentiel
 * Pour les opérations qui peuvent échouer temporairement (réseau, API externe, etc.)
 */

export interface RetryOptions {
  maxRetries?: number // Nombre maximum de tentatives (défaut: 3)
  initialDelay?: number // Délai initial en ms (défaut: 1000)
  maxDelay?: number // Délai maximum en ms (défaut: 10000)
  backoffMultiplier?: number // Multiplicateur pour le backoff (défaut: 2)
  retryableErrors?: string[] // Patterns d'erreurs qui doivent être retentées
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
  retryableErrors: ["network", "timeout", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND"],
}

/**
 * Vérifie si une erreur est retentable
 */
function isRetryableError(error: any, retryableErrors: string[]): boolean {
  const errorMessage = (error?.message || String(error)).toLowerCase()
  return retryableErrors.some(pattern => errorMessage.includes(pattern.toLowerCase()))
}

/**
 * Calcule le délai avant la prochaine tentative avec backoff exponentiel
 */
function calculateDelay(attempt: number, options: Required<RetryOptions>): number {
  const delay = options.initialDelay * Math.pow(options.backoffMultiplier, attempt)
  return Math.min(delay, options.maxDelay)
}

/**
 * Exécute une fonction avec retry automatique et backoff exponentiel
 * @param fn Fonction à exécuter (peut être async)
 * @param options Options de retry
 * @returns Résultat de la fonction
 * @throws La dernière erreur si toutes les tentatives échouent
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options }
  let lastError: any

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error: any) {
      lastError = error

      // Si c'est la dernière tentative, lancer l'erreur
      if (attempt === opts.maxRetries) {
        break
      }

      // Vérifier si l'erreur est retentable
      if (!isRetryableError(error, opts.retryableErrors)) {
        throw error
      }

      // Calculer le délai avec backoff exponentiel
      const delay = calculateDelay(attempt, opts)
      
      // Logger le retry
      console.warn(
        `⚠️  Tentative ${attempt + 1}/${opts.maxRetries + 1} échouée. Nouvelle tentative dans ${delay}ms...`,
        error.message
      )

      // Attendre avant de réessayer
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  // Toutes les tentatives ont échoué
  throw lastError
}

/**
 * Wrapper pour les opérations Blob qui nécessitent un retry
 */
export async function retryBlobOperation<T>(
  operation: () => Promise<T>,
  options?: RetryOptions
): Promise<T> {
  return retryWithBackoff(operation, {
    maxRetries: 3,
    initialDelay: 1000,
    maxDelay: 10000,
    backoffMultiplier: 2,
    retryableErrors: ["network", "timeout", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "blob", "vercel"],
    ...options,
  })
}


