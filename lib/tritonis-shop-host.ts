/** Préfixe interne App Router (dossier `app/tritonis-shop`). */
export const TRITONIS_SHOP_ROUTE_PREFIX = "/tritonis-shop"

/** Prod : shop.tritonis.ca */
export const TRITONIS_SHOP_PROD_HOST = "shop.tritonis.ca"

/** Local : shop.tritonis.localhost */
export const TRITONIS_SHOP_LOCAL_HOST = "shop.tritonis.localhost"

export function normalizeTritonisShopHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

export function getTritonisShopLocalDomain() {
  return normalizeTritonisShopHostname(
    process.env.TRITONIS_SHOP_LOCAL_DOMAIN || TRITONIS_SHOP_LOCAL_HOST,
  )
}

export function getTritonisShopDomain() {
  return normalizeTritonisShopHostname(
    process.env.TRITONIS_SHOP_DOMAIN || TRITONIS_SHOP_PROD_HOST,
  )
}

export function isTritonisShopPublicHost(hostname?: string | null) {
  const host = normalizeTritonisShopHostname(hostname)
  if (!host) return false
  if (host === getTritonisShopDomain()) return true
  if (host === getTritonisShopLocalDomain()) return true
  return false
}

export function getTritonisShopPublicHostname(isLocal: boolean) {
  return isLocal ? getTritonisShopLocalDomain() : getTritonisShopDomain()
}
export function toTritonisShopInternalPath(pathname: string) {
  if (!pathname || pathname === "/") return TRITONIS_SHOP_ROUTE_PREFIX
  if (
    pathname === TRITONIS_SHOP_ROUTE_PREFIX ||
    pathname.startsWith(`${TRITONIS_SHOP_ROUTE_PREFIX}/`)
  ) {
    return pathname
  }
  return `${TRITONIS_SHOP_ROUTE_PREFIX}${pathname.startsWith("/") ? pathname : `/${pathname}`}`
}

export function toTritonisShopPublicPath(path: string, onShopHost: boolean) {
  const normalized = path.startsWith("/") ? path : `/${path}`
  if (normalized === TRITONIS_SHOP_ROUTE_PREFIX) {
    return onShopHost ? "/" : TRITONIS_SHOP_ROUTE_PREFIX
  }
  if (normalized.startsWith(`${TRITONIS_SHOP_ROUTE_PREFIX}/`)) {
    const rest = normalized.slice(TRITONIS_SHOP_ROUTE_PREFIX.length)
    return onShopHost ? rest || "/" : normalized
  }
  return onShopHost ? normalized : `${TRITONIS_SHOP_ROUTE_PREFIX}${normalized}`
}

export function isTritonisShopRewritePassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/dev-login") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/tritonis-shop/logo") ||
    pathname.startsWith(TRITONIS_SHOP_ROUTE_PREFIX)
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
