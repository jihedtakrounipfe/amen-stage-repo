/**
 * Exceptions CSP :
 * - script-src et style-src gardent 'unsafe-inline' tant qu'aucun nonce n'est fourni.
 *   Next.js, les pages d'impression, le JSON-LD, Google Analytics et Turnstile
 *   injectent des scripts inline. Un nonce dans script-src fait ignorer
 *   'unsafe-inline' : il ne faut donc pas l'activer tant que chaque script
 *   ne recoit pas ce nonce.
 * - style-src garde 'unsafe-inline' meme avec un nonce, car les attributs style
 *   ne sont pas couverts par un nonce de style.
 * - 'unsafe-eval' reste reserve au developpement Next.js.
 * - Cloudflare Turnstile, Google Analytics, les images Vercel Blob, Unsplash,
 *   Flagcdn et les tuiles OpenStreetMap sont des ressources deja utilisees.
 * - frame-src accepte 'self' et Vercel Blob : l'administration affiche les
 *   documents dans un iframe. La route de telechargement redirige vers Blob,
 *   seule la reponse finale (Blob) doit accepter l'integration.
 * - media-src accepte Vercel Blob : videos des vehicules.
 * - connect-src accepte Vercel Blob : le service worker de l'app terrain
 *   met en cache les images produits.
 * - camera=(self) : le scanner de codes-barres de l'app terrain lit la camera.
 * HSTS et upgrade-insecure-requests ne sont emis que lorsque l'appelant
 * confirme un deploiement HTTPS.
 * Le nonce est optionnel et n'est pas active par next.config.js.
 */
const BLOB_HOSTS = ["https://*.blob.vercel-storage.com", "https://*.public.blob.vercel-storage.com"]
const TILE_HOSTS = ["https://tile.openstreetmap.org", "https://*.tile.openstreetmap.org"]
const ANALYTICS_HOSTS = [
  "https://www.google-analytics.com",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://www.googletagmanager.com",
]
const TURNSTILE = "https://challenges.cloudflare.com"

const HSTS_VALUE = "max-age=15552000; includeSubDomains"
const PERMISSIONS_POLICY = [
  "camera=(self)",
  "microphone=()",
  "geolocation=(self)",
  "payment=()",
  "usb=()",
  "browsing-topics=()",
].join(", ")

function scriptSources({ nonce, production }) {
  const hosts = [TURNSTILE, "https://www.googletagmanager.com", "https://www.google-analytics.com"]
  if (nonce) {
    const sources = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...hosts]
    if (!production) sources.push("'unsafe-eval'")
    return sources
  }
  const sources = ["'self'", "'unsafe-inline'", ...hosts]
  if (!production) sources.push("'unsafe-eval'")
  return sources
}

function contentSecurityPolicy({ production, nonce, https }) {
  const scripts = scriptSources({ nonce, production })
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    `script-src ${scripts.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    [
      "img-src 'self' data: blob:",
      ...BLOB_HOSTS,
      "https://images.unsplash.com",
      "https://flagcdn.com",
      ...TILE_HOSTS,
      "https://www.google-analytics.com",
      "https://www.googletagmanager.com",
    ].join(" "),
    "font-src 'self' data:",
    ["media-src 'self' blob:", ...BLOB_HOSTS].join(" "),
    [
      "connect-src 'self'",
      TURNSTILE,
      ...ANALYTICS_HOSTS,
      "https://generativelanguage.googleapis.com",
      ...TILE_HOSTS,
      ...BLOB_HOSTS,
    ].join(" "),
    ["frame-src 'self'", TURNSTILE, ...BLOB_HOSTS].join(" "),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "form-action 'self'",
  ]
  if (https) directives.push("upgrade-insecure-requests")
  return directives.join("; ")
}

function securityHeaders({ hsts = false, production = true, nonce = "" } = {}) {
  const headers = [
    ["X-Content-Type-Options", "nosniff"],
    ["X-Frame-Options", "DENY"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    ["Permissions-Policy", PERMISSIONS_POLICY],
    ["Cross-Origin-Opener-Policy", "same-origin"],
    ["X-Permitted-Cross-Domain-Policies", "none"],
    [
      "Content-Security-Policy",
      contentSecurityPolicy({ production, nonce: nonce || undefined, https: hsts }),
    ],
  ]
  if (hsts) headers.push(["Strict-Transport-Security", HSTS_VALUE])
  return headers
}

function toNextHeaders(pairs) {
  return pairs.map(([key, value]) => ({ key, value }))
}

/**
 * Regles pour `headers()` de next.config.js. Next.js applique les regles dans
 * l'ordre et la derniere valeur d'une meme cle l'emporte : les exceptions
 * doivent donc suivre la regle globale.
 */
function securityHeaderRules({ hsts = false, production = true, prefix = [] } = {}) {
  const extra = prefix.map(([key, value]) => ({ key, value }))
  return [
    { source: "/:path*", headers: [...extra, ...toNextHeaders(securityHeaders({ hsts, production }))] },
    { source: "/api/:path*", headers: [{ key: "Cross-Origin-Resource-Policy", value: "same-origin" }] },
  ]
}

module.exports = { securityHeaders, securityHeaderRules }
