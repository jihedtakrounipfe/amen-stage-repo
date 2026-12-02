/** Préfixe interne App Router (dossier `app/gros`). */
export const GROS_ROUTE_PREFIX = "/gros"
/** Préfixe public Amen Shop (localhost:3000/shop, shop.amenglobal.tn). */
export const SHOP_PUBLIC_PREFIX = "/shop"

export function normalizeGrosHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

export function getGrosDomain() {
  const host = normalizeGrosHostname(
    process.env.SHOP_DOMAIN || process.env.GROS_DOMAIN || "shop.amenglobal.tn",
  )
  if (host === "gros.amenglobal.tn" || host.startsWith("gros.")) return "shop.amenglobal.tn"
  return host
}

/**
 * Hôte public Amen Shop : shop.amenglobal.tn et shop.localhost.
 */
export function isGrosPublicHost(hostname?: string | null) {
  const host = normalizeGrosHostname(hostname)
  if (!host) return false
  if (host === getGrosDomain()) return true
  if (host === "shop.localhost" || host === "shop.local") return true
  return false
}

/** Ancien hôte `gros.*` — redirigé vers `shop.*`. */
export function isLegacyGrosHost(hostname?: string | null) {
  const host = normalizeGrosHostname(hostname)
  return host === "gros.localhost" || host === "gros.local" || host === "gros.amenglobal.tn"
}

export function getShopPublicHostname(isLocal: boolean) {
  return isLocal ? "shop.localhost" : getGrosDomain()
}

function stripKnownPrefix(normalized: string) {
  for (const prefix of [GROS_ROUTE_PREFIX, SHOP_PUBLIC_PREFIX]) {
    if (normalized === prefix) return "/"
    if (normalized.startsWith(`${prefix}/`)) return normalized.slice(prefix.length)
  }
  return normalized
}

export function toGrosPublicPath(path: string, onGrosHost: boolean) {
  const normalized = path.startsWith("/") ? path : `/${path}`
  const withoutPrefix = stripKnownPrefix(normalized)

  if (onGrosHost) return withoutPrefix || "/"
  if (withoutPrefix === "/") return SHOP_PUBLIC_PREFIX
  return `${SHOP_PUBLIC_PREFIX}${withoutPrefix}`
}

export function toGrosInternalPath(pathname: string) {
  if (!pathname || pathname === "/") return GROS_ROUTE_PREFIX
  if (pathname === GROS_ROUTE_PREFIX || pathname.startsWith(`${GROS_ROUTE_PREFIX}/`)) {
    return pathname
  }
  if (pathname === SHOP_PUBLIC_PREFIX) return GROS_ROUTE_PREFIX
  if (pathname.startsWith(`${SHOP_PUBLIC_PREFIX}/`)) {
    return `${GROS_ROUTE_PREFIX}${pathname.slice(SHOP_PUBLIC_PREFIX.length)}`
  }
  return `${GROS_ROUTE_PREFIX}${pathname.startsWith("/") ? pathname : `/${pathname}`}`
}

export function isGrosRewritePassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/ops") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/dev-login") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/shop/logo") ||
    pathname.startsWith("/shop/products") ||
    pathname.startsWith("/shop/hero") ||
    pathname.startsWith(GROS_ROUTE_PREFIX)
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
