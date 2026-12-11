import createMiddleware from 'next-intl/middleware'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { routing } from './i18n/routing'
import { getAuthJwt } from './lib/auth-token'
import {
  isCarsPublicHost,
  isCarsRewritePassthrough,
  toCarsInternalPath,
} from './lib/cars-host'
import {
  isAmenGroupPassthrough,
  isAmenGroupRootHost,
  isAmenPublicAssetPath,
  isAmenRewritePassthrough,
  isFcrPublicHost,
  getFcrRedirectHost,
  toFcrPublicPathFromAmenRoute,
  isLocalDevRootHost,
  isGroupPortalPath,
  toAmenInternalPath,
} from './lib/amen-host'
import {
  isGrosPublicHost,
  isGrosRewritePassthrough,
  isLegacyGrosHost,
  getShopPublicHostname,
  toGrosInternalPath,
} from './lib/gros-host'
import {
  isTritonisShopPublicHost,
  isTritonisShopRewritePassthrough,
  getTritonisShopPublicHostname,
  getTritonisShopLocalDomain,
  toTritonisShopInternalPath,
} from './lib/tritonis-shop-host'
import {
  isTritonisPortalPublicHost,
  isTritonisPortalLegacyHost,
  isTritonisPortalPath,
  getTritonisPortalDomain,
} from './lib/tritonis-portal-host'
import { getTradingCanonicalHost, getTradingDomain } from './lib/trading-site-url'
import { isOpsPublicHost, isOpsRewritePassthrough, toOpsInternalPath } from './lib/ops/host'
import { devGateCookieValue, readDevGatePassword, safeEqual } from './lib/dev-gate'
import { staffPageDecision, type AuthRead } from './lib/staff-gate'
import { logSecurityEvent, requestIp } from './lib/security-events'

// Create next-intl middleware
const intlMiddleware = createMiddleware(routing)

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])

function isOriginAllowlistedApi(pathname: string) {
  return (
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/ops/agents/") ||
    pathname.startsWith("/api/ops/cron/")
  )
}

/** Bloque les mutations API cross-origin quand Origin est présent et ne matche pas Host. */
function rejectCrossOriginApi(request: NextRequest, pathname: string) {
  if (!pathname.startsWith("/api/") || !UNSAFE_METHODS.has(request.method) || isOriginAllowlistedApi(pathname)) {
    return null
  }
  const origin = request.headers.get("origin")
  if (!origin) return null
  try {
    const originHost = new URL(origin).host.toLowerCase()
    const requestHost = (request.headers.get("host") || "").toLowerCase()
    if (originHost && requestHost && originHost !== requestHost) {
      return NextResponse.json({ error: "Origin refusee" }, { status: 403 })
    }
  } catch {
    return NextResponse.json({ error: "Origin refusee" }, { status: 403 })
  }
  return null
}

async function staffAccess(request: NextRequest, pathname: string) {
  let read: AuthRead
  try {
    const token = await getAuthJwt(request)
    read = token
      ? { state: "ok", role: typeof token.role === "string" ? token.role : null }
      : { state: "missing" }
  } catch {
    read = { state: "error" }
  }
  const decision = staffPageDecision(read)
  if (decision === "allow") return null
  if (decision === "unauthorized") {
    logSecurityEvent({
      event: "authz.denied",
      outcome: "denied",
      reason: "staff_role_required",
      route: pathname,
      ip: requestIp(request),
      method: request.method,
      role: read.state === "ok" ? read.role : undefined,
      status: 403,
    })
  }
  const url = request.nextUrl.clone()
  url.pathname = decision === "login" ? "/login" : "/unauthorized"
  if (decision === "login") url.searchParams.set("callbackUrl", pathname)
  return NextResponse.redirect(url)
}

function setShopFaviconCookie(request: NextRequest, response: NextResponse) {
  response.cookies.set("ts-favicon", "shop", {
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    sameSite: "lax",
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
  })
  return response
}

function isLocalSiteHost(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost") ||
    hostname === "cars.local" ||
    hostname === "shop.local" ||
    hostname === "fcr.local" ||
    hostname === "fcr.localhost" ||
    hostname === getTritonisShopLocalDomain()
  )
}

function matchesDomain(hostname: string, domain: string) {
  const host = hostname.split(":")[0].toLowerCase()
  const normalized = domain.toLowerCase().replace(/^www\./, "")
  return host === normalized || host === `www.${normalized}` || host.endsWith(`.${normalized}`)
}

function redirectToHost(request: NextRequest, hostname: string, pathname: string) {
  const url = request.nextUrl.clone()
  url.hostname = hostname
  url.pathname = pathname || "/"
  if (!isLocalSiteHost(hostname)) {
    url.protocol = "https:"
    url.port = ""
  }
  return NextResponse.redirect(url)
}

export async function middleware(request: NextRequest) {
  const host = (request.headers.get('host') || '').split(':')[0].toLowerCase()
  const pathname = request.nextUrl.pathname

  const originDenied = rejectCrossOriginApi(request, pathname)
  if (originDenied) return originDenied

  // Protection par mot de passe (ENABLE_DEV_PROTECTION=true).
  // Le mot de passe vient de DEV_GATE_PASSWORD. Sites Amen publics : pas de gate.
  // Tritonis (shop, motors) reste protégé.
  const isDevProtectionEnabled = process.env.ENABLE_DEV_PROTECTION === 'true'
  
  if (isDevProtectionEnabled) {
    // L'administration conserve sa propre authentification NextAuth.
    // La protection temporaire ne doit pas remplacer l'écran de connexion admin.
    const isOpsPath =
      isOpsPublicHost(host) ||
      pathname.startsWith("/ops") ||
      pathname.startsWith("/api/ops") ||
      pathname === "/ops-sw"
    const isAdminAuthPath =
      pathname === "/login" ||
      pathname.startsWith("/admin") ||
      pathname === "/unauthorized" ||
      isOpsPath

    const isAmenPublicSite =
      isAmenGroupRootHost(host) ||
      isFcrPublicHost(host) ||
      isGrosPublicHost(host) ||
      isLegacyGrosHost(host) ||
      isCarsPublicHost(host) ||
      pathname.startsWith('/group') ||
      pathname.startsWith('/cars') ||
      pathname.startsWith('/gros') ||
      pathname.startsWith('/shop') ||
      pathname.startsWith('/amen') ||
      (isLocalDevRootHost(host) && isGroupPortalPath(pathname))

    if (pathname.startsWith('/api/dev-auth') || pathname === '/dev-login') {
      return NextResponse.next()
    }

    if (!isAdminAuthPath && !isAmenPublicSite) {
      const configured = readDevGatePassword(process.env.DEV_GATE_PASSWORD)
      const devAuthCookie = request.cookies.get('dev-auth')
      const expected = configured.ok ? await devGateCookieValue(configured.password) : ""
      if (!configured.ok || !devAuthCookie || !safeEqual(devAuthCookie.value, expected)) {
        const url = request.nextUrl.clone()
        url.pathname = '/dev-login'
        url.searchParams.set('callbackUrl', pathname)
        return NextResponse.redirect(url)
      }
    }
  }

  // Skip middleware for API routes (including auth)
  if (pathname.startsWith('/api')) {
    return NextResponse.next()
  }

  // Google crawle /favicon.ico à la racine. Sans rewrite hôte, Amen n'a pas de fichier.
  if (pathname === "/favicon.ico" || pathname === "/icon" || pathname === "/icon.png") {
    const url = request.nextUrl.clone()
    if (isGrosPublicHost(host)) {
      url.pathname = "/shop/logo/icons/favicon-48x48.png"
      return NextResponse.rewrite(url)
    }
    const shopFavicon =
      isTritonisShopPublicHost(host) ||
      request.cookies.get("ts-favicon")?.value === "shop" ||
      (request.headers.get("referer") || "").includes("/tritonis-shop") ||
      (request.headers.get("referer") || "").includes("shop.tritonis")
    if (shopFavicon) {
      url.pathname = "/tritonis-shop/logo/icons/favicon-48x48.png"
      return NextResponse.rewrite(url)
    }
    if (isCarsPublicHost(host)) {
      url.pathname = "/cars/logo/icons/favicon-48x48.png"
      return NextResponse.rewrite(url)
    }
    if (isAmenGroupRootHost(host) || isLocalDevRootHost(host)) {
      url.pathname = "/group/logo/icons/favicon-48x48.png"
      return NextResponse.rewrite(url)
    }
    if (isFcrPublicHost(host)) {
      url.pathname = "/amen/logo/icons/favicon-48x48.png"
      return NextResponse.rewrite(url)
    }
    if (matchesDomain(host, process.env.AMEN_DOMAIN || "amenglobal.tn")) {
      url.pathname = "/amen/logo/icons/icon-192.png"
      return NextResponse.rewrite(url)
    }
    if (matchesDomain(host, process.env.TRADING_DOMAIN || "tritonismotors.com")) {
      url.pathname = "/trading/logo/icons/favicon-96x96.png"
      return NextResponse.rewrite(url)
    }
  }

  const grosDomain = getShopPublicHostname(false)
  const tritonisShopDomain = getTritonisShopPublicHostname(false)
  const tradingDomain = getTradingDomain()
  const amenDomain = process.env.AMEN_DOMAIN || 'amenglobal.tn'
  const adminDomain = process.env.ADMIN_DOMAIN || 'admin.amenglobal.tn'

  if (isOpsPublicHost(host)) {
    // Manifeste et icônes de l'app installable : servis tels quels, sans connexion ni langue.
    if (/^\/terrain[-.][a-z0-9.-]+$/i.test(pathname)) {
      return NextResponse.next()
    }
    if (pathname === "/ops" || pathname.startsWith("/ops/")) {
      const visible = pathname === "/ops" ? "/" : pathname.slice("/ops".length) || "/"
      return redirectToHost(request, host, visible)
    }
    // L'administration n'existe pas sur l'app : après connexion (mot de passe ou Google), accueil de l'app.
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return redirectToHost(request, host, "/")
    }
    if (!isOpsRewritePassthrough(pathname)) {
      const denied = await staffAccess(request, pathname)
      if (denied) return denied
      const url = request.nextUrl.clone()
      url.pathname = toOpsInternalPath(pathname)
      return NextResponse.rewrite(url)
    }
  }

  // Tritonis.ca n'est plus servi par ce projet (portail archivé).
  // shop.tritonis.ca n'est pas concerné : son hôte reste géré plus bas.
  if (isTritonisPortalLegacyHost(host) || isTritonisPortalPublicHost(host)) {
    return new NextResponse("Not Found", { status: 404 })
  }

  // Ancien domaine gros.* → shop.*
  if (isLegacyGrosHost(host)) {
    return redirectToHost(request, getShopPublicHostname(isLocalSiteHost(host)), pathname)
  }

  // Amen Cars : cars.amenglobal.tn (et cars.localhost en local).
  // URL visible `/contact` → route interne `/cars/contact` (rewrite, pas de redirect).
  if (isCarsPublicHost(host)) {
    const url = request.nextUrl.clone()

    if (
      pathname === "/gros" ||
      pathname.startsWith("/gros/") ||
      pathname === "/shop" ||
      pathname.startsWith("/shop/")
    ) {
      const fromShop = pathname === "/shop" || pathname.startsWith("/shop/")
      const prefix = fromShop ? "/shop" : "/gros"
      return redirectToHost(
        request,
        isLocalSiteHost(host) ? "shop.localhost" : grosDomain.replace(/^www\./, ""),
        pathname === prefix ? "/" : pathname.slice(prefix.length) || "/",
      )
    }

    // Amen Assistance et Tritonis ne se servent pas sur le domaine Cars.
    if (pathname === "/amen" || pathname.startsWith("/amen/")) {
      const amenUrl = request.nextUrl.clone()
      const isLocal = isLocalSiteHost(host)
      amenUrl.hostname = getFcrRedirectHost(isLocal)
      if (!isLocal) {
        amenUrl.protocol = "https:"
        amenUrl.port = ""
      }
      amenUrl.pathname = toFcrPublicPathFromAmenRoute(pathname)
      return NextResponse.redirect(amenUrl)
    }
    if (pathname === "/trading" || pathname.startsWith("/trading/")) {
      const tradingUrl = request.nextUrl.clone()
      if (host === "cars.localhost" || host === "cars.local" || host.endsWith(".localhost")) {
        tradingUrl.hostname = "localhost"
        return NextResponse.redirect(tradingUrl)
      }
      tradingUrl.protocol = "https:"
      tradingUrl.hostname = getTradingCanonicalHost()
      tradingUrl.port = ""
      tradingUrl.pathname = pathname === "/trading" ? "/" : pathname.slice("/trading".length) || "/"
      return NextResponse.redirect(tradingUrl)
    }

    // Anciennes URLs `/cars/...` → chemins publics `/...` (une redirection, puis rewrite).
    // Ne pas toucher aux fichiers statiques de /public/cars (logo, stock, hero…).
    if (
      (pathname === "/cars" || pathname.startsWith("/cars/")) &&
      !pathname.startsWith("/cars/logo") &&
      !pathname.startsWith("/cars/stock") &&
      !pathname.startsWith("/cars/hero") &&
      pathname !== "/cars/sitemap.xml" &&
      !/\.(?:png|jpe?g|webp|avif|svg|ico|gif)$/i.test(pathname)
    ) {
      url.pathname = pathname === "/cars" ? "/" : pathname.slice("/cars".length)
      return NextResponse.redirect(url)
    }

    if (pathname === "/sitemap.xml") {
      url.pathname = "/cars/sitemap.xml"
      return NextResponse.rewrite(url)
    }
    if (pathname === "/showroom") {
      url.pathname = "/vehicules"
      return NextResponse.redirect(url)
    }
    if (!isCarsRewritePassthrough(pathname)) {
      url.pathname = toCarsInternalPath(pathname)
      return NextResponse.rewrite(url)
    }
    return NextResponse.next()
  }

  // Tritonis Shop : shop.tritonis.ca (et shop.tritonis.localhost en local).
  if (isTritonisShopPublicHost(host)) {
    const url = request.nextUrl.clone()

    if (pathname === "/trading" || pathname.startsWith("/trading/")) {
      return redirectToHost(
        request,
        getTradingCanonicalHost(),
        pathname === "/trading" ? "/" : pathname.slice("/trading".length) || "/",
      )
    }

    if (
      (pathname === "/gros" || pathname.startsWith("/gros/")) ||
      (pathname === "/shop" || pathname.startsWith("/shop/"))
    ) {
      return redirectToHost(
        request,
        isLocalSiteHost(host) ? "shop.localhost" : grosDomain.replace(/^www\./, ""),
        pathname.replace(/^\/(gros|shop)/, "") || "/",
      )
    }

    if (pathname === "/sitemap.xml") {
      url.pathname = "/tritonis-shop/sitemap.xml"
      return NextResponse.rewrite(url)
    }

    if (!isTritonisShopRewritePassthrough(pathname)) {
      url.pathname = toTritonisShopInternalPath(pathname)
      const shopHeaders = new Headers(request.headers)
      shopHeaders.set("x-pathname", "/tritonis-shop")
      return setShopFaviconCookie(request, NextResponse.rewrite(url, { request: { headers: shopHeaders } }))
    }
    return NextResponse.next()
  }

  // Amen Shop : shop.amenglobal.tn (et shop.localhost en local).
  if (isGrosPublicHost(host)) {
    const url = request.nextUrl.clone()

    if (pathname === "/amen" || pathname.startsWith("/amen/")) {
      if (isAmenPublicAssetPath(pathname)) {
        return NextResponse.next()
      }
      if (isLocalSiteHost(host)) {
        if (isGroupPortalPath(pathname)) {
          return redirectToHost(request, "localhost", "/amen")
        }
        return redirectToHost(
          request,
          getFcrRedirectHost(true),
          toFcrPublicPathFromAmenRoute(pathname),
        )
      }
      return redirectToHost(
        request,
        getFcrRedirectHost(false),
        toFcrPublicPathFromAmenRoute(pathname),
      )
    }
    if (pathname === "/cars" || pathname.startsWith("/cars/")) {
      if (
        pathname.startsWith("/cars/logo") ||
        pathname.startsWith("/cars/stock") ||
        pathname.startsWith("/cars/hero")
      ) {
        return NextResponse.next()
      }
      return redirectToHost(
        request,
        isLocalSiteHost(host) ? "cars.localhost" : (process.env.CARS_DOMAIN || "cars.amenglobal.tn").replace(/^www\./, ""),
        pathname === "/cars" ? "/" : pathname.slice("/cars".length) || "/",
      )
    }
    if (pathname === "/trading" || pathname.startsWith("/trading/")) {
      if (isLocalSiteHost(host)) {
        url.pathname = "/"
        return NextResponse.redirect(url)
      }
      return redirectToHost(
        request,
        getTradingCanonicalHost(),
        pathname === "/trading" ? "/" : pathname.slice("/trading".length) || "/",
      )
    }

    if (
      ((pathname === "/gros" || pathname.startsWith("/gros/")) ||
        (pathname === "/shop" || pathname.startsWith("/shop/"))) &&
      pathname !== "/gros/sitemap.xml" &&
      !/\.(?:png|jpe?g|webp|avif|svg|ico|gif)$/i.test(pathname)
    ) {
      const fromShop = pathname === "/shop" || pathname.startsWith("/shop/")
      const prefix = fromShop ? "/shop" : "/gros"
      url.pathname = pathname === prefix ? "/" : pathname.slice(prefix.length)
      return NextResponse.redirect(url)
    }

    if (pathname === "/sitemap.xml") {
      url.pathname = "/gros/sitemap.xml"
      return NextResponse.rewrite(url)
    }
    if (!isGrosRewritePassthrough(pathname)) {
      url.pathname = toGrosInternalPath(pathname)
      return NextResponse.rewrite(url)
    }
    return NextResponse.next()
  }

  // Isoler Amen Shop sur son hôte public.
  // Les fichiers du logo restent servis partout (admin, e-mails, OG).
  if (
    (pathname === "/gros" ||
      pathname.startsWith("/gros/") ||
      pathname === "/shop" ||
      pathname.startsWith("/shop/")) &&
    !pathname.startsWith("/shop/logo") &&
    !pathname.startsWith("/shop/products") &&
    !pathname.startsWith("/shop/hero") &&
    !/\.(?:png|jpe?g|webp|avif|svg|ico|gif)$/i.test(pathname) &&
    !isLocalSiteHost(host) &&
    (isAmenGroupRootHost(host) || matchesDomain(host, tradingDomain))
  ) {
    const fromShop = pathname === "/shop" || pathname.startsWith("/shop/")
    const prefix = fromShop ? "/shop" : "/gros"
    return redirectToHost(
      request,
      grosDomain.replace(/^www\./, ""),
      pathname === prefix ? "/" : pathname.slice(prefix.length) || "/",
    )
  }

  // Tritonis Shop isolé sur shop.tritonis.*
  if (
    (pathname === "/tritonis-shop" || pathname.startsWith("/tritonis-shop/")) &&
    !pathname.startsWith("/tritonis-shop/logo") &&
    !isLocalSiteHost(host) &&
    (matchesDomain(host, tradingDomain) || isAmenGroupRootHost(host)) &&
    !isTritonisPortalPublicHost(host)
  ) {
    return redirectToHost(
      request,
      tritonisShopDomain.replace(/^www\./, ""),
      pathname === "/tritonis-shop" ? "/" : pathname.slice("/tritonis-shop".length) || "/",
    )
  }

  // localhost:3000/tritonis-shop → routes internes
  if (
    (pathname === "/tritonis-shop" || pathname.startsWith("/tritonis-shop/")) &&
    !pathname.startsWith("/tritonis-shop/logo") &&
    !isTritonisShopPublicHost(host)
  ) {
    const url = request.nextUrl.clone()
    url.pathname = toTritonisShopInternalPath(pathname)
    const shopHeaders = new Headers(request.headers)
    shopHeaders.set("x-pathname", "/tritonis-shop")
    return setShopFaviconCookie(request, NextResponse.rewrite(url, { request: { headers: shopHeaders } }))
  }

  // localhost:3000/gros → /shop (l’URL publique n’affiche plus « gros »)
  if (
    (pathname === "/gros" || pathname.startsWith("/gros/")) &&
    !isGrosPublicHost(host)
  ) {
    const url = request.nextUrl.clone()
    url.pathname = pathname === "/gros" ? "/shop" : `/shop${pathname.slice("/gros".length)}`
    return NextResponse.redirect(url)
  }

  // localhost:3000/shop → routes internes /gros (hors fichiers statiques)
  if (
    (pathname === "/shop" || pathname.startsWith("/shop/")) &&
    !pathname.startsWith("/shop/logo") &&
    !pathname.startsWith("/shop/products") &&
    !pathname.startsWith("/shop/hero")
  ) {
    const url = request.nextUrl.clone()
    url.pathname = toGrosInternalPath(pathname)
    return NextResponse.rewrite(url)
  }

  // Les fichiers destinés aux robots doivent rester à la racine,
  // sans réécriture vers /fr, /en ou /ar.
  if (
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    /^\/google[a-f0-9]+\.html$/i.test(pathname)
  ) {
    return NextResponse.next()
  }

  // Dev local : portail sur localhost/amen · FCR sur fcr.localhost
  if (isLocalDevRootHost(host)) {
    const url = request.nextUrl.clone()

    if (isGroupPortalPath(pathname)) {
      url.pathname = "/group"
      return NextResponse.rewrite(url)
    }

    if (pathname.startsWith("/amen/") && !isAmenPublicAssetPath(pathname)) {
      return redirectToHost(
        request,
        getFcrRedirectHost(true),
        toFcrPublicPathFromAmenRoute(pathname),
      )
    }

    if (pathname === "/") {
      url.pathname = "/amen"
      return NextResponse.redirect(url)
    }
  }

  // Portail groupe : amenglobal.tn (landing vers FCR, Shop, Cars).
  if (isAmenGroupRootHost(host)) {
    const url = request.nextUrl.clone()

    if (
      pathname === "/gros" ||
      pathname.startsWith("/gros/") ||
      pathname === "/shop" ||
      pathname.startsWith("/shop/")
    ) {
      const fromShop = pathname === "/shop" || pathname.startsWith("/shop/")
      const prefix = fromShop ? "/shop" : "/gros"
      return redirectToHost(
        request,
        getShopPublicHostname(isLocalSiteHost(host)),
        pathname === prefix ? "/" : pathname.slice(prefix.length) || "/",
      )
    }

    if (pathname === "/cars" || pathname.startsWith("/cars/")) {
      if (
        pathname.startsWith("/cars/logo") ||
        pathname.startsWith("/cars/stock") ||
        pathname.startsWith("/cars/hero")
      ) {
        return NextResponse.next()
      }
      return redirectToHost(
        request,
        isLocalSiteHost(host) ? "cars.localhost" : process.env.CARS_DOMAIN || "cars.amenglobal.tn",
        pathname === "/cars" ? "/" : pathname.slice("/cars".length) || "/",
      )
    }

    if (pathname === "/amen" || pathname.startsWith("/amen/")) {
      if (isAmenPublicAssetPath(pathname)) {
        return NextResponse.next()
      }
      return redirectToHost(
        request,
        getFcrRedirectHost(isLocalSiteHost(host)),
        toFcrPublicPathFromAmenRoute(pathname),
      )
    }

    if (pathname === "/") {
      url.pathname = "/group"
      return NextResponse.rewrite(url)
    }

    if (pathname === "/sitemap.xml") {
      url.pathname = "/group/sitemap.xml"
      return NextResponse.rewrite(url)
    }

    if (!isAmenGroupPassthrough(pathname)) {
      return NextResponse.redirect(new URL("/", request.url))
    }

    return NextResponse.next()
  }

  // FCR & Assistance : fcr.amenglobal.tn (ex-racine amenglobal.tn).
  if (isFcrPublicHost(host)) {
    const url = request.nextUrl.clone()

    if (
      pathname === "/gros" ||
      pathname.startsWith("/gros/") ||
      pathname === "/shop" ||
      pathname.startsWith("/shop/")
    ) {
      const fromShop = pathname === "/shop" || pathname.startsWith("/shop/")
      const prefix = fromShop ? "/shop" : "/gros"
      return redirectToHost(
        request,
        getShopPublicHostname(isLocalSiteHost(host)),
        pathname === prefix ? "/" : pathname.slice(prefix.length) || "/",
      )
    }

    if (pathname === "/cars" || pathname.startsWith("/cars/")) {
      if (
        pathname.startsWith("/cars/logo") ||
        pathname.startsWith("/cars/stock") ||
        pathname.startsWith("/cars/hero")
      ) {
        return NextResponse.next()
      }
      return redirectToHost(
        request,
        isLocalSiteHost(host) ? "cars.localhost" : process.env.CARS_DOMAIN || "cars.amenglobal.tn",
        pathname === "/cars" ? "/" : pathname.slice("/cars".length) || "/",
      )
    }

    if (
      pathname.startsWith("/images/") &&
      /\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(pathname)
    ) {
      url.pathname = `/amen${pathname}`
      return NextResponse.rewrite(url)
    }

    if (pathname === "/amen" || pathname.startsWith("/amen/")) {
      if (isAmenPublicAssetPath(pathname)) {
        return NextResponse.next()
      }
      url.pathname = pathname === "/amen" ? "/" : pathname.slice("/amen".length) || "/"
      return NextResponse.redirect(url)
    }

    if (pathname === "/sitemap.xml") {
      url.pathname = "/amen/sitemap.xml"
      return NextResponse.rewrite(url)
    }

    if (!isAmenRewritePassthrough(pathname)) {
      url.pathname = toAmenInternalPath(pathname)
      return NextResponse.rewrite(url)
    }

    return NextResponse.next()
  }

  // Ancien chemin /tritonis sur Amen ou Motors : redirige vers le site externe Tritonis.ca.
  if (
    isTritonisPortalPath(pathname) &&
    !isLocalSiteHost(host) &&
    (matchesDomain(host, tradingDomain) || isAmenGroupRootHost(host))
  ) {
    return redirectToHost(request, getTritonisPortalDomain(), "/")
  }

  // Servir chaque vitrine depuis la racine de son domaine public.
  // L'URL visible reste "/" tandis que Next.js rend la route interne associée.
  if (pathname === '/') {
    const url = request.nextUrl.clone()

    if (matchesDomain(host, tradingDomain)) {
      url.pathname = '/trading'
      return NextResponse.rewrite(url)
    }
    if (isTritonisShopPublicHost(host)) {
      url.pathname = '/tritonis-shop'
      return setShopFaviconCookie(request, NextResponse.rewrite(url))
    }
  }

  // Protection des routes admin
  if (pathname.startsWith('/admin') || pathname.startsWith('/ops') || host.includes(adminDomain)) {
    const denied = await staffAccess(request, pathname)
    if (denied) return denied
  }

  // Protection des routes dashboard (amen)
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/login')) {
    // Ces routes sont gérées par les layouts respectifs
    return NextResponse.next()
  }

  // Protection des routes d'opération client (amen)
  // Exclure la page de fin d'opération qui nécessite une authentification NextAuth
  if (pathname.startsWith('/amen/operation') && pathname !== '/amen/operation/completed') {
    // Accepter soit le token client, soit une session NextAuth (mais pas les admins)
    const clientToken = request.cookies.get('client_access_token')
    
    // Si pas de token client, vérifier la session NextAuth
    if (!clientToken) {
      try {
        const token = await getAuthJwt(request)
        
        // Si pas de session NextAuth, rediriger vers la page de connexion
        if (!token) {
          const url = request.nextUrl.clone()
          url.pathname = '/amen/access'
          url.searchParams.set('redirect', pathname)
          return NextResponse.redirect(url)
        }
        
        // Rediriger les admins vers leur espace admin
        if (token.role === 'ADMIN' || token.role === 'AGENT') {
          const url = request.nextUrl.clone()
          url.pathname = '/admin'
          return NextResponse.redirect(url)
        }
      } catch (error) {
        // Si erreur de vérification, rediriger vers la page de connexion
        const url = request.nextUrl.clone()
        url.pathname = '/amen/access'
        url.searchParams.set('redirect', pathname)
        return NextResponse.redirect(url)
      }
    }

    // La validation complète sera faite dans la page elle-même
    return NextResponse.next()
  }

  // Protection de la page de fin d'opération (nécessite authentification NextAuth)
  if (pathname === '/amen/operation/completed') {
    try {
      const token = await getAuthJwt(request)
      
      if (!token) {
        const url = request.nextUrl.clone()
        url.pathname = '/amen/access'
        return NextResponse.redirect(url)
      }
      
      // Rediriger les admins vers leur espace admin
      if (token.role === 'ADMIN' || token.role === 'AGENT') {
        const url = request.nextUrl.clone()
        url.pathname = '/admin'
        return NextResponse.redirect(url)
      }
    } catch {
      const url = request.nextUrl.clone()
      url.pathname = '/amen/access'
      return NextResponse.redirect(url)
    }
  }

  // Skip intl middleware for dev-login page
  if (pathname === '/dev-login') {
    return NextResponse.next()
  }

  // Skip intl middleware for app sections that handle their own routing (cookie-based locale, etc.)
  if (
    pathname.startsWith('/trading') ||
    pathname.startsWith('/amen') ||
    pathname.startsWith('/group') ||
    pathname.startsWith('/gros') ||
    pathname.startsWith('/shop') ||
    pathname.startsWith('/cars') ||
    pathname.startsWith('/tritonis-shop') ||
    pathname === '/tritonis' ||
    pathname.startsWith('/ops') ||
    pathname.startsWith('/admin')
  ) {
    return NextResponse.next()
  }

  // Apply next-intl middleware for locale routing (only for [locale] routes)
  return intlMiddleware(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - videos (static video files in /public/videos)
     * - favicon.ico (favicon file)
     * Les routes /api sont incluses pour la vérification Origin (puis next() immédiat).
     */
    '/((?!_next/static|_next/image|videos|trading/logo|amen/logo|amen/images|cars/logo|cars/stock|cars/hero|shop/logo|shop/products|shop/hero|tritonis-shop/logo|tritonis/logo|google[^/]+\\.html|llms\\.txt|robots\\.txt).*)',
  ],
}
