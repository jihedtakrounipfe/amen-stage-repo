/** Préfixe interne App Router (dossier `app/amen` = site FCR). */
export const AMEN_ROUTE_PREFIX = "/amen"

/** Préfixe interne portail groupe (dossier `app/group`). */
export const GROUP_ROUTE_PREFIX = "/group"

export function normalizeAmenHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

/** Racine du groupe : amenglobal.tn (prod) · localhost/amen (dev). */
export function getAmenGroupDomain() {
  return normalizeAmenHostname(process.env.AMEN_DOMAIN || "amenglobal.tn")
}

/** Site FCR / Assistance : fcr.amenglobal.tn (prod) · fcr.localhost (dev). */
export function getFcrDomain() {
  return normalizeAmenHostname(process.env.FCR_DOMAIN || "fcr.amenglobal.tn")
}

export function getFcrLocalDomain() {
  return normalizeAmenHostname(process.env.FCR_LOCAL_DOMAIN || "fcr.localhost")
}

export function getAmenGroupSiteUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_AMEN_GROUP_URL
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000/amen"
  }
  return `https://www.${getAmenGroupDomain()}`
}

/** Libellé public du site (jamais l’URL locale de dev). */
export function getAmenGroupDisplayHost() {
  const domain = getAmenGroupDomain()
  return domain === "amenglobal.tn" ? "amenglobal.tn" : domain
}

function parseSiteHostname(url?: string | null) {
  const value = (url || "").trim()
  if (!value) return ""
  try {
    const absolute = /^https?:\/\//i.test(value) ? value : `https://${value}`
    return normalizeAmenHostname(new URL(absolute).hostname)
  } catch {
    return ""
  }
}

function toPublicSiteUrl(url: string) {
  const trimmed = url.trim().replace(/\/$/, "")
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  const host = parseSiteHostname(trimmed)
  const local = host.includes("localhost") || host.endsWith(".local")
  return `${local ? "http" : "https"}://${trimmed.replace(/^\/+/, "")}`
}

/** URL FCR utilisable : jamais le portail groupe ni localhost. */
function isUsableFcrSiteUrl(url?: string | null) {
  const value = (url || "").trim()
  if (!value) return false
  if (value.includes("amenglobal.tn/amen")) return false
  const host = parseSiteHostname(value)
  if (!host || isAmenGroupRootHost(host) || isLocalDevRootHost(host)) return false
  return true
}

export function getFcrSiteUrl() {
  if (process.env.NODE_ENV !== "production") {
    return `http://${getFcrLocalDomain()}:3000`
  }
  const fromFcr = process.env.NEXT_PUBLIC_FCR_URL?.trim()
  if (fromFcr && isUsableFcrSiteUrl(fromFcr)) return toPublicSiteUrl(fromFcr)
  const legacy = process.env.NEXT_PUBLIC_AMEN_URL?.trim()
  if (legacy && isUsableFcrSiteUrl(legacy)) return toPublicSiteUrl(legacy)
  return `https://${getFcrDomain()}`
}

export function isAmenGroupRootHost(hostname?: string | null) {
  const host = normalizeAmenHostname(hostname)
  const group = getAmenGroupDomain()
  return host === group || host === `www.${group}`
}

export function isLocalDevRootHost(hostname?: string | null) {
  const host = normalizeAmenHostname(hostname)
  return host === "localhost" || host === "127.0.0.1"
}

export function isFcrPublicHost(hostname?: string | null) {
  const host = normalizeAmenHostname(hostname)
  if (!host) return false
  if (host === getFcrDomain()) return true
  return host === getFcrLocalDomain() || host === "fcr.localhost" || host === "fcr.local"
}

export function isLocalFcrDevHost(hostname?: string | null) {
  const host = normalizeAmenHostname(hostname)
  return host === getFcrLocalDomain() || host === "fcr.localhost" || host === "fcr.local"
}

/** Hôte public FCR pour redirections : fcr.localhost en dev, fcr.amenglobal.tn en prod. */
export function getFcrRedirectHost(isLocal: boolean) {
  return isLocal ? getFcrLocalDomain() : getFcrDomain()
}

/** `/amen/tarif` → `/tarif` sur le domaine FCR public. */
export function toFcrPublicPathFromAmenRoute(pathname: string) {
  return pathname === "/amen" ? "/" : pathname.slice("/amen".length) || "/"
}

export function isGroupPortalPath(pathname: string) {
  return pathname === "/amen" || pathname === "/amen/"
}

export function toAmenInternalPath(pathname: string) {
  if (!pathname || pathname === "/") return AMEN_ROUTE_PREFIX
  if (pathname === AMEN_ROUTE_PREFIX || pathname.startsWith(`${AMEN_ROUTE_PREFIX}/`)) {
    return pathname
  }
  return `${AMEN_ROUTE_PREFIX}${pathname.startsWith("/") ? pathname : `/${pathname}`}`
}

/** Fichiers statiques sous /public/amen — ne pas réécrire ni rediriger. */
export function isAmenPublicAssetPath(pathname: string) {
  return (
    pathname.startsWith("/amen/logo") ||
    pathname.startsWith("/amen/images") ||
    pathname === "/amen/og-image.jpg"
  )
}

export function isAmenRewritePassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/ops") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/dev-login") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith(AMEN_ROUTE_PREFIX)
  ) {
    return true
  }

  if (
    pathname === "/robots.txt" ||
    pathname === "/llms.txt" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon" ||
    pathname === "/icon.png" ||
    /^\/google[a-f0-9]+\.html$/i.test(pathname)
  ) {
    return true
  }

  return /\.[a-z0-9]+$/i.test(pathname)
}

export function isAmenGroupPassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/ops") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/group") ||
    isAmenPublicAssetPath(pathname)
  ) {
    return true
  }

  if (
    pathname === "/robots.txt" ||
    pathname === "/llms.txt" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon" ||
    pathname === "/icon.png" ||
    /^\/google[a-f0-9]+\.html$/i.test(pathname)
  ) {
    return true
  }

  return /\.[a-z0-9]+$/i.test(pathname)
}
