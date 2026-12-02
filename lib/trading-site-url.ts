/**
 * URL publique du site Tritonis Motors (liens emails, metadata, etc.).
 * Prod : www.tritonismotors.com — le portail Tritonis.ca n'est plus servi par ce projet.
 */
const TRADING_PROD_URL = "https://www.tritonismotors.com"
const TRADING_PROD_HOST = "tritonismotors.com"
const TRADING_PROD_CANONICAL_HOST = "www.tritonismotors.com"

/** Ancien domaine Motors / apex portail — ne jamais l’utiliser pour Tritonis Motors. */
function isTritonisPortalOrLegacyMotorsHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^www\./, "")
  return (
    host === "tritonis.ca" ||
    host === "portal.tritonis.ca" ||
    host === "motors.tritonis.ca"
  )
}

function normalizeTradingUrl(raw: string): string | null {
  const url = raw.replace(/\/$/, "")
  if (/localhost|127\.0\.0\.1/i.test(url)) return null
  const withProtocol = /^https?:\/\//i.test(url) ? url : `https://${url}`
  try {
    const parsed = new URL(withProtocol)
    if (isTritonisPortalOrLegacyMotorsHost(parsed.hostname)) return null
    return withProtocol
  } catch {
    return null
  }
}

export function getTradingSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_TRADING_URL,
    process.env.TRADING_DOMAIN
      ? `https://${process.env.TRADING_DOMAIN.replace(/^https?:\/\//, "")}`
      : undefined,
    // Compatibilité avec l'ancien nom de variable.
    process.env.TRITONIS_DOMAIN
      ? `https://${process.env.TRITONIS_DOMAIN.replace(/^https?:\/\//, "")}`
      : undefined,
  ]

  for (const raw of candidates) {
    if (!raw) continue
    const normalized = normalizeTradingUrl(raw)
    if (normalized) return normalized
  }

  return TRADING_PROD_URL
}

/**
 * Lien vitrine depuis le portail Tritonis → domaine Motors.
 * Refuse tritonis.ca (portail) pour éviter une boucle sur le même site.
 */
export function getTradingPublicSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_TRADING_PUBLIC_URL?.trim()
  if (fromEnv) {
    const cleaned = fromEnv.replace(/\/$/, "")
    if (/localhost|127\.0\.0\.1/i.test(cleaned)) return cleaned
    const normalized = normalizeTradingUrl(cleaned)
    if (normalized) return normalized
  }
  // Préférer l’URL Motors absolue dès qu’elle est configurée (même en local).
  const configured = process.env.NEXT_PUBLIC_TRADING_URL?.trim()
  if (configured) {
    const normalized = normalizeTradingUrl(configured)
    if (normalized) return normalized
  }
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000/trading"
  }
  return getTradingSiteUrl()
}

export function getTradingDisplayHost(): string {
  try {
    return new URL(getTradingSiteUrl()).host
  } catch {
    return TRADING_PROD_CANONICAL_HOST
  }
}

/** Domaine Motors (sans www), pour matching middleware. */
export function getTradingDomain(): string {
  const fromEnv = process.env.TRADING_DOMAIN?.trim()
  if (fromEnv) {
    const host = fromEnv
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .toLowerCase()
    if (host && !isTritonisPortalOrLegacyMotorsHost(host)) return host
  }
  try {
    return new URL(getTradingSiteUrl()).hostname.replace(/^www\./, "")
  } catch {
    return TRADING_PROD_HOST
  }
}

/** Hôte canonique pour redirects vers Motors (préfère www en prod). */
export function getTradingCanonicalHost(): string {
  try {
    const host = new URL(getTradingSiteUrl()).hostname.toLowerCase()
    if (/localhost|127\.0\.0\.1/i.test(host)) return host
    return host
  } catch {
    return TRADING_PROD_CANONICAL_HOST
  }
}
