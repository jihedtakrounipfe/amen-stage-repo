const script = `
const CACHE = "amen-ops-v6"
const APP_HOSTS = ["app.amenglobal.tn", "app.localhost", "app.local"]
const ON_APP_HOST = APP_HOSTS.includes(self.location.hostname)
const BASE = ON_APP_HOST ? "" : "/ops"
const PAGES = ["/jour", "/terrain", "/tournees", "/clients", "/sortie"].map((path) => BASE + path)

self.addEventListener("install", (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(PAGES.map((url) => keep(cache, url)))).catch(() => undefined))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== IMAGE_CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  )
})

/** Une page valide de l'app (pas la page de connexion après une session expirée). */
function cacheable(response) {
  if (!response || !response.ok || response.redirected || response.type === "opaqueredirect") return false
  return !new URL(response.url || "http://x/").pathname.startsWith("/login")
}

async function keep(cache, url) {
  try {
    const response = await fetch(url, { credentials: "include", cache: "no-store" })
    if (!cacheable(response)) return null
    const html = await response.clone().text()
    await cache.put(url, response)
    return html
  } catch (error) {
    return null
  }
}

/** Fichiers JS / CSS cités par une page (y compris ceux chargés plus tard par Next). */
function assetsOf(html) {
  const found = new Set()
  const pattern = /(?:\\/?_next\\/)?static\\/(?:chunks|css|media)\\/[^"'\\s\\\\)]+?\\.(?:js|css|woff2)/g
  let match
  while ((match = pattern.exec(html))) found.add("/_next/" + match[0].replace(/^\\/?_next\\//, ""))
  return [...found]
}

async function warm(urls) {
  const cache = await caches.open(CACHE)
  const list = (urls && urls.length ? urls : PAGES).map((path) => (path.startsWith(BASE + "/") || !BASE ? path : BASE + path))
  let pages = 0
  const assets = new Set()
  for (const url of list) {
    const html = await keep(cache, url)
    if (html === null) continue
    pages += 1
    for (const asset of assetsOf(html)) assets.add(asset)
  }
  let kept = 0
  await Promise.all(
    [...assets].map(async (asset) => {
      if (await cache.match(asset)) {
        kept += 1
        return
      }
      try {
        const response = await fetch(asset)
        if (response.ok) {
          await cache.put(asset, response)
          kept += 1
        }
      } catch (error) {}
    })
  )
  return { pages, assets: kept }
}

self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "warm") return
  const port = event.ports && event.ports[0]
  event.waitUntil(
    warm(event.data.urls)
      .then((result) => port && port.postMessage(result))
      .catch(() => port && port.postMessage({ pages: 0, assets: 0 }))
  )
})

function handled(url, request) {
  if (url.pathname.startsWith("/_next/static")) return true
  if (url.pathname === "/ops-sw") return true
  if (url.pathname.startsWith("/api/")) return false
  if (url.pathname.startsWith("/ops") || url.pathname.startsWith("/terrain")) return request.mode === "navigate" || url.pathname.startsWith("/ops/manifest")
  return ON_APP_HOST && request.mode === "navigate"
}

async function fromCache(request) {
  return (
    (await caches.match(request, { ignoreVary: true })) ||
    (await caches.match(request, { ignoreVary: true, ignoreSearch: true }))
  )
}

// Photos des articles (stockage Vercel Blob) : gardées dans le téléphone pour vendre sans réseau.
const IMAGE_CACHE = "amen-ops-images-v1"
function isProductImage(url) {
  return url.hostname.endsWith(".blob.vercel-storage.com") && url.pathname.indexOf("/OPS_PRODUCTS/") !== -1
}

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (isProductImage(url)) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreVary: true })
        if (cached) return cached
        try {
          const response = await fetch(request)
          if (response && (response.ok || response.type === "opaque")) cache.put(request, response.clone())
          return response
        } catch (error) {
          return Response.error()
        }
      })
    )
    return
  }
  if (url.origin !== self.location.origin || !handled(url, request)) return

  // Fichiers de l'app : ils ne changent jamais (nom unique) → d'abord le téléphone.
  if (url.pathname.startsWith("/_next/static")) {
    event.respondWith(
      fromCache(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(CACHE).then((cache) => cache.put(request, copy))
            }
            return response
          })
      )
    )
    return
  }

  // Pages : d'abord le réseau (données fraîches). Réseau absent, ou trop lent (plus de 4 s) alors
  // qu'une copie existe : la dernière version gardée s'affiche, la fraîche la remplace en arrière-plan.
  const network = fetch(request).then((response) => {
    if (cacheable(response)) {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(url.pathname + url.search, copy))
    }
    return response
  })
  event.waitUntil(network.catch(() => undefined))
  event.respondWith(
    (async () => {
      const cached = await fromCache(request)
      const slow = cached ? new Promise((resolve) => setTimeout(() => resolve(cached), 4000)) : null
      try {
        return await (slow ? Promise.race([network, slow]) : network)
      } catch (error) {
        if (cached) return cached
        if (request.mode === "navigate") {
          return (
            (await caches.match(BASE + "/jour", { ignoreVary: true })) ||
            (await caches.match(BASE + "/terrain", { ignoreVary: true })) ||
            new Response("<meta charset=utf-8><body style='font:16px system-ui;padding:24px'><h1>Hors ligne</h1><p>Cette page n'a pas été préparée pour le mode hors ligne. Ouvrez « Ma journée ».</p></body>", {
              headers: { "content-type": "text/html; charset=utf-8" },
            })
          )
        }
        return Response.error()
      }
    })()
  )
})
`

export function GET() {
  return new Response(script, {
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      "service-worker-allowed": "/",
      "cache-control": "no-cache",
    },
  })
}
