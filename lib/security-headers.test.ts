import assert from "node:assert/strict"
import { createRequire } from "node:module"
import test from "node:test"

type Options = { hsts?: boolean; production?: boolean; nonce?: string }
type Rule = { source: string; headers: Array<{ key: string; value: string }> }

const require = createRequire(import.meta.url)
const { securityHeaders, securityHeaderRules } = require("./security-headers.js") as {
  securityHeaders: (options?: Options) => Array<[string, string]>
  securityHeaderRules: (options?: { hsts?: boolean; production?: boolean; prefix?: Array<[string, string]> }) => Rule[]
}

function headerMap(options?: Options) {
  return new Map(securityHeaders(options))
}

function directive(policy: string, name: string) {
  return policy.split("; ").find((part) => part === name || part.startsWith(`${name} `)) ?? ""
}

test("les en-tetes de base sont presents sans HSTS hors HTTPS", () => {
  const headers = headerMap({ hsts: false, production: true })
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff")
  assert.equal(headers.get("X-Frame-Options"), "DENY")
  assert.equal(headers.get("Referrer-Policy"), "strict-origin-when-cross-origin")
  assert.equal(headers.get("Cross-Origin-Opener-Policy"), "same-origin")
  assert.equal(headers.get("X-Permitted-Cross-Domain-Policies"), "none")
  assert.equal(headers.has("Strict-Transport-Security"), false)
  const policy = headers.get("Content-Security-Policy") ?? ""
  assert.match(policy, /frame-ancestors 'none'/)
  assert.match(policy, /object-src 'none'/)
  assert.match(policy, /base-uri 'self'/)
  assert.match(policy, /form-action 'self'/)
  assert.match(policy, /challenges\.cloudflare\.com/)
  assert.equal(policy.includes("'unsafe-eval'"), false)
  assert.equal(policy.includes("upgrade-insecure-requests"), false)
})

test("HSTS et upgrade-insecure-requests ne sont ajoutes que dans le contexte HTTPS demande", () => {
  const headers = headerMap({ hsts: true, production: false })
  assert.match(headers.get("Strict-Transport-Security") ?? "", /max-age=15552000; includeSubDomains/)
  const policy = headers.get("Content-Security-Policy") ?? ""
  assert.match(policy, /'unsafe-eval'/)
  assert.match(policy, /upgrade-insecure-requests/)
})

test("un nonce retire unsafe-inline des scripts et le laisse pour les styles", () => {
  const policy = headerMap({ production: true, nonce: "abc123" }).get("Content-Security-Policy") ?? ""
  const script = directive(policy, "script-src")
  assert.match(script, /'nonce-abc123'/)
  assert.equal(script.includes("'unsafe-inline'"), false)
  assert.match(directive(policy, "style-src"), /'unsafe-inline'/)
})

test("Permissions-Policy autorise la camera et la position pour l'app terrain seulement", () => {
  const policy = headerMap().get("Permissions-Policy") ?? ""
  assert.match(policy, /camera=\(self\)/)
  assert.match(policy, /geolocation=\(self\)/)
  assert.match(policy, /microphone=\(\)/)
  assert.match(policy, /payment=\(\)/)
})

test("la CSP garde les ressources utilisees par l'app", () => {
  const policy = headerMap().get("Content-Security-Policy") ?? ""
  assert.match(directive(policy, "frame-src"), /'self'/)
  assert.match(directive(policy, "frame-src"), /\*\.blob\.vercel-storage\.com/)
  assert.match(directive(policy, "media-src"), /\*\.blob\.vercel-storage\.com/)
  assert.match(directive(policy, "connect-src"), /\*\.blob\.vercel-storage\.com/)
  assert.match(directive(policy, "img-src"), /tile\.openstreetmap\.org/)
  assert.match(directive(policy, "worker-src"), /blob:/)
  assert.equal(directive(policy, "default-src"), "default-src 'self'")
  for (const name of ["script-src", "connect-src", "img-src", "frame-src", "media-src"]) {
    assert.equal(/(^|\s)(\*|https:|http:)(\s|$)/.test(directive(policy, name)), false, `${name} sans joker`)
  }
})

test("les regles Next.js appliquent la base partout puis CORP sur les API", () => {
  const rules = securityHeaderRules({ production: true, prefix: [["X-Robots-Tag", "noindex"]] })
  assert.equal(rules[0].source, "/:path*")
  const keys = rules[0].headers.map((header) => header.key)
  assert.equal(keys[0], "X-Robots-Tag")
  for (const key of ["Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Permissions-Policy"]) {
    assert.ok(keys.includes(key), key)
  }
  const api = rules.find((rule) => rule.source === "/api/:path*")
  assert.deepEqual(api?.headers, [{ key: "Cross-Origin-Resource-Policy", value: "same-origin" }])
  assert.equal(rules.some((rule) => rule.headers.some((header) => header.key === "Cache-Control")), false)
})

test("next.config.js retire X-Powered-By et emet les regles de securite", async () => {
  const config = require("../next.config.js") as { poweredByHeader?: boolean; headers: () => Promise<Rule[]> }
  assert.equal(config.poweredByHeader, false)
  const rules = await config.headers()
  const global = rules.find((rule) => rule.source === "/:path*")
  assert.ok(global?.headers.some((header) => header.key === "Content-Security-Policy"))
  assert.ok(rules.findIndex((rule) => rule.source === "/:path*") < rules.findIndex((rule) => rule.source === "/api/:path*"))
})

test("next.config.js n'emet HSTS que pour un deploiement HTTPS declare", async () => {
  const config = require("../next.config.js") as { headers: () => Promise<Rule[]> }
  const saved = { vercel: process.env.VERCEL_ENV, hsts: process.env.SECURITY_HSTS }
  const hasHsts = async () =>
    (await config.headers()).some((rule) => rule.headers.some((header) => header.key === "Strict-Transport-Security"))
  try {
    delete process.env.VERCEL_ENV
    delete process.env.SECURITY_HSTS
    assert.equal(await hasHsts(), false)
    process.env.SECURITY_HSTS = "true"
    assert.equal(await hasHsts(), true)
    process.env.VERCEL_ENV = "production"
    process.env.SECURITY_HSTS = "false"
    assert.equal(await hasHsts(), false)
    delete process.env.SECURITY_HSTS
    assert.equal(await hasHsts(), true)
  } finally {
    if (saved.vercel === undefined) delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV = saved.vercel
    if (saved.hsts === undefined) delete process.env.SECURITY_HSTS
    else process.env.SECURITY_HSTS = saved.hsts
  }
})
