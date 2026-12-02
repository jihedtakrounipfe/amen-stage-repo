/** Préfixe interne App Router (dossier `app/tritonis-portal`). */
export const TRITONIS_PORTAL_ROUTE_PREFIX = "/tritonis-portal"

/** Prod : tritonis.ca (apex) — Motors = www.tritonismotors.com, Shop = shop.tritonis.ca */
export const TRITONIS_PORTAL_PROD_HOST = "tritonis.ca"

/** Ancien host portail (redirigé vers l’apex). */
export const TRITONIS_PORTAL_LEGACY_HOST = "portal.tritonis.ca"

export function normalizeTritonisPortalHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

export function getTritonisPortalDomain() {
  return normalizeTritonisPortalHostname(
    process.env.TRITONIS_PORTAL_DOMAIN || TRITONIS_PORTAL_PROD_HOST,
  )
}

export function isTritonisPortalPublicHost(hostname?: string | null) {
  const host = normalizeTritonisPortalHostname(hostname)
  return host === getTritonisPortalDomain()
}

export function isTritonisPortalLegacyHost(hostname?: string | null) {
  const host = normalizeTritonisPortalHostname(hostname)
  return host === TRITONIS_PORTAL_LEGACY_HOST
}

/** Chemin public local : /tritonis (pas /tritonis-shop). */
export function isTritonisPortalPath(pathname: string) {
  return pathname === "/tritonis" || pathname === "/tritonis/"
}

export function getTritonisPortalSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_TRITONIS_PORTAL_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000/tritonis"
  }
  return `https://${getTritonisPortalDomain()}`
}

export function getTritonisPortalHomeHref() {
  if (process.env.NODE_ENV !== "production") return "/tritonis"
  return "/"
}

export function isTritonisPortalPassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/ops") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/tritonis-portal") ||
    pathname.startsWith("/tritonis/logo") ||
    pathname.startsWith("/dev-login")
  ) {
    return true
  }
  if (
    pathname === "/robots.txt" ||
    pathname === "/llms.txt" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon" ||
    pathname === "/icon.png"
  ) {
    return true
  }
  return /\.[a-z0-9]+$/i.test(pathname)
}
