import assert from "node:assert/strict"
import { createHash, createHmac } from "node:crypto"
import test from "node:test"
import { createAnomalyDetector } from "./security-anomaly"
import {
  buildSecurityEvent,
  hashIdentifier,
  hashIp,
  logSecurityEvent,
  normalizeRoute,
  securityLogSalt,
  setAnomalyDetector,
  setSecurityEventSink,
  type SecurityEventRecord,
} from "./security-events"

// Sel explicite pour les tests (évite de dépendre du sel de test implicite).
if (!process.env.SECURITY_LOG_SALT) process.env.SECURITY_LOG_SALT = "sel-test-default"
import { hmacSha256Hex, sha256Hex } from "./security-hash"
import { logShareTokenFailure, shareFailureLog } from "./share-failure"
import { checkRateLimit, RATE_LIMIT_MAX_KEYS, rateLimitStoreSize, resetRateLimit } from "./rate-limit"

// Hors règle Gitleaks generic-api-key : jeton de fixture basse entropie (>=32, lettres+chiffres).
const SHARE_TOKEN = "sharetokentestfixtureaaaa0001xx"

function capture() {
  const lines: string[] = []
  setSecurityEventSink((line) => lines.push(line))
  setAnomalyDetector(createAnomalyDetector())
  return {
    lines,
    records: () => lines.map((line) => JSON.parse(line) as SecurityEventRecord),
    restore: () => {
      setSecurityEventSink(null)
      setAnomalyDetector(null)
    },
  }
}

test("SHA-256 et HMAC purs TypeScript identiques a node:crypto", () => {
  for (const input of ["", "abc", "é€😀", "x".repeat(55), "y".repeat(64), "z".repeat(1000)]) {
    assert.equal(sha256Hex(input), createHash("sha256").update(input).digest("hex"))
    assert.equal(hmacSha256Hex("sel", input), createHmac("sha256", "sel").update(input).digest("hex"))
  }
  const longKey = "k".repeat(100)
  assert.equal(hmacSha256Hex(longKey, "m"), createHmac("sha256", longKey).update("m").digest("hex"))
})

test("hash stable, tronque, non reversible et dependant du sel", () => {
  const previous = process.env.SECURITY_LOG_SALT
  try {
    process.env.SECURITY_LOG_SALT = "sel-test-1"
    const a = hashIp("203.0.113.42")
    assert.equal(a, hashIp(" 203.0.113.42 "))
    assert.equal(a, hashIp("::ffff:203.0.113.42"))
    assert.match(a ?? "", /^[0-9a-f]{16}$/)
    assert.notEqual(a, hashIp("203.0.113.43"))
    assert.notEqual(hashIdentifier("x", "ip"), hashIdentifier("x", "user"))
    assert.equal(hashIdentifier("Alice@Example.com", "account"), hashIdentifier("alice@example.com", "account"))
    assert.equal(hashIp(""), undefined)
    assert.equal(hashIp(null), undefined)
    process.env.SECURITY_LOG_SALT = "sel-test-2"
    assert.notEqual(hashIp("203.0.113.42"), a)
    assert.notEqual(a, sha256Hex("ip:203.0.113.42").slice(0, 16))
  } finally {
    if (previous === undefined) delete process.env.SECURITY_LOG_SALT
    else process.env.SECURITY_LOG_SALT = previous
  }
})

test("SECURITY_LOG_SALT obligatoire hors NODE_ENV=test ; sel de test autorise", () => {
  const env = process.env as Record<string, string | undefined>
  const previousSalt = env.SECURITY_LOG_SALT
  const previousEnv = env.NODE_ENV
  const previousAuth = env.AUTH_SECRET
  const previousNextAuth = env.NEXTAUTH_SECRET
  try {
    delete env.SECURITY_LOG_SALT
    env.AUTH_SECRET = "auth-secret-ne-doit-pas-servir-de-sel"
    env.NEXTAUTH_SECRET = "nextauth-secret-ne-doit-pas-servir-de-sel"
    env.NODE_ENV = "production"
    assert.throws(() => securityLogSalt(), /SECURITY_LOG_SALT is required/)
    assert.throws(() => hashIp("203.0.113.42"), /SECURITY_LOG_SALT is required/)
    env.NODE_ENV = "development"
    assert.throws(() => securityLogSalt(), /SECURITY_LOG_SALT is required/)
    env.NODE_ENV = "test"
    const testSalt = securityLogSalt()
    assert.equal(typeof testSalt, "string")
    assert.ok(testSalt.length > 8)
    assert.notEqual(testSalt, "tradingcompany-security-log-v1")
    assert.notEqual(testSalt, env.AUTH_SECRET)
    env.SECURITY_LOG_SALT = "sel-explicite-runtime"
    env.NODE_ENV = "production"
    assert.equal(securityLogSalt(), "sel-explicite-runtime")
  } finally {
    if (previousSalt === undefined) delete env.SECURITY_LOG_SALT
    else env.SECURITY_LOG_SALT = previousSalt
    if (previousEnv === undefined) delete env.NODE_ENV
    else env.NODE_ENV = previousEnv
    if (previousAuth === undefined) delete env.AUTH_SECRET
    else env.AUTH_SECRET = previousAuth
    if (previousNextAuth === undefined) delete env.NEXTAUTH_SECRET
    else env.NEXTAUTH_SECRET = previousNextAuth
  }
})

test("route normalisee sans query string ni jeton ni identifiant", () => {
  assert.equal(normalizeRoute(`/api/share/${SHARE_TOKEN}?download=true`), "/api/share/:token")
  assert.equal(normalizeRoute(`https://x.test/api/share/${SHARE_TOKEN}/download#a`), "/api/share/:token/download")
  assert.equal(normalizeRoute("/api/documents/clx1abcd2efgh3ijkl4mnop5q/download"), "/api/documents/:id/download")
  assert.equal(normalizeRoute("/admin/users/550e8400-e29b-41d4-a716-446655440000"), "/admin/users/:id")
  assert.equal(normalizeRoute("/login?callbackUrl=/admin&token=abc"), "/login")
  assert.equal(normalizeRoute("/u/alice@example.com"), "/u/:redacted")
  assert.equal(normalizeRoute(new Request("http://x.test/api/auth/callback/credentials?x=1")), "/api/auth/callback/credentials")
})

test("contrat JSON : une ligne, champs obligatoires, aucune donnee en clair", () => {
  const cap = capture()
  try {
    logSecurityEvent({
      event: "auth.login_failure",
      outcome: "failure",
      route: "/api/auth/callback/credentials?email=alice@example.com",
      ip: "203.0.113.42",
      account: "alice@example.com",
      reason: "bad_password alice@example.com\nline2",
      provider: "credentials",
    })
    assert.equal(cap.lines.length, 1)
    const line = cap.lines[0]
    assert.equal(line.includes("\n"), false)
    for (const secret of ["alice@example.com", "203.0.113.42"]) assert.equal(line.includes(secret), false)
    const record = JSON.parse(line)
    assert.equal(record.logger, "security")
    assert.equal(record.event, "auth.login_failure")
    assert.equal(record.level, "warn")
    assert.equal(record.outcome, "failure")
    assert.equal(record.role, "anonymous")
    assert.equal(record.route, "/api/auth/callback/credentials")
    assert.match(record.ip_hash, /^[0-9a-f]{16}$/)
    assert.match(record.account_ref, /^[0-9a-f]{16}$/)
    assert.match(record.reason, /^[A-Za-z0-9_.:\-[\]]+$/)
    assert.ok(!Number.isNaN(Date.parse(record.ts)))
    assert.equal(new Date(record.ts).toISOString(), record.ts)
    console.log(`EXEMPLE_LIGNE_JSON ${line}`)
  } finally {
    cap.restore()
  }
})

test("niveaux, roles et compteurs normalises", () => {
  const ok = buildSecurityEvent({ event: "auth.login_success", outcome: "success", userId: "user-1", role: "ADMIN", count: 2.7 })
  assert.equal(ok.level, "info")
  assert.equal(ok.role, "ADMIN")
  assert.equal(ok.count, 2)
  assert.match(ok.user_ref ?? "", /^[0-9a-f]{16}$/)
  assert.equal(JSON.stringify(ok).includes("user-1"), false)
  const weird = buildSecurityEvent({ event: "authz.denied", outcome: "denied", role: "<script>", count: -4, level: "error" })
  assert.equal(weird.role, "SCRIPT")
  assert.equal(weird.count, 0)
  assert.equal(weird.level, "error")
})

test("rafale d echecs : un seul security.anomaly_detected par fenetre", () => {
  const cap = capture()
  try {
    for (let i = 0; i < 25; i += 1) {
      logSecurityEvent({ event: "auth.login_failure", outcome: "failure", ip: "198.51.100.7", account: `user${i}@example.com`, route: "/api/auth/callback/credentials" })
    }
    const anomalies = cap.records().filter((r) => r.event === "security.anomaly_detected")
    assert.equal(anomalies.length, 1)
    assert.equal(anomalies[0].reason, "auth_failures_ip")
    assert.equal(anomalies[0].logger, "security")
    assert.equal(anomalies[0].ip_hash, hashIp("198.51.100.7"))
    assert.equal(anomalies[0].count, 10)
    assert.equal(anomalies[0].threshold, 10)
    assert.equal(anomalies[0].window_s, 300)
    assert.equal(cap.lines.join("").includes("198.51.100.7"), false)
    console.log(`EXEMPLE_LIGNE_JSON ${cap.lines[cap.lines.length - 1 - 15]}`)
  } finally {
    cap.restore()
  }
})

test("une sortie defaillante ne casse jamais l appelant", () => {
  setSecurityEventSink(() => {
    throw new Error("stdout ferme")
  })
  try {
    assert.doesNotThrow(() => logSecurityEvent({ event: "auth.logout", outcome: "success" }))
  } finally {
    setSecurityEventSink(null)
  }
})

test("jeton de partage refuse : jeton hache, expire distingue, enumeration detectee", () => {
  const cap = capture()
  try {
    const request = new Request(`http://x.test/api/share/${SHARE_TOKEN}?download=true`, {
      headers: { "x-forwarded-for": "192.0.2.10, 10.0.0.1" },
    })
    logShareTokenFailure({ reason: "expired", token: SHARE_TOKEN, request })
    for (let i = 0; i < 9; i += 1) logShareTokenFailure({ reason: "not_found", token: `${SHARE_TOKEN}${i}`, request })
    const records = cap.records()
    assert.equal(records[0].event, "share.token_expired")
    assert.equal(records[0].route, "/api/share/:token")
    assert.equal(records[0].ip_hash, hashIp("192.0.2.10"))
    assert.match(records[0].resource_ref ?? "", /^[0-9a-f]{16}$/)
    assert.equal(records[1].event, "share.token_invalid")
    assert.equal(cap.lines.join("").includes(SHARE_TOKEN), false)
    assert.equal(cap.lines.join("").includes("192.0.2.10"), false)
    assert.equal(records.filter((r) => r.event === "security.anomaly_detected" && r.reason === "share_token_enumeration").length, 1)
  } finally {
    cap.restore()
  }
})

test("journal d echec de partage en JSON sans message d exception", () => {
  const error = Object.assign(new Error("invalid invocation where token: abc for bob@example.com"), { code: "P2021" })
  const line = shareFailureLog("creation\ndossier", error)
  const record = JSON.parse(line)
  assert.equal(line.includes("\n"), false)
  assert.equal(line.includes("bob@example.com"), false)
  assert.equal(record.error_code, "P2021")
  assert.equal(record.action, "creation_dossier")
})

test("rate limit : un evenement par fenetre et memoire bornee", () => {
  const cap = capture()
  try {
    const opts = { maxRequests: 2, windowMs: 60_000, userId: "user-rl", operation: "upload" }
    resetRateLimit("user-rl", "upload")
    assert.equal(checkRateLimit(opts).allowed, true)
    assert.equal(checkRateLimit(opts).allowed, true)
    for (let i = 0; i < 5; i += 1) assert.equal(checkRateLimit(opts).allowed, false)
    const events = cap.records().filter((r) => r.event === "rate_limit.exceeded")
    assert.equal(events.length, 1)
    assert.equal(events[0].outcome, "blocked")
    assert.equal(events[0].reason, "upload")
    assert.equal(events[0].user_ref, hashIdentifier("user-rl", "user"))
    assert.equal(cap.lines.join("").includes("user-rl"), false)
    for (let i = 0; i < RATE_LIMIT_MAX_KEYS + 50; i += 1) {
      checkRateLimit({ maxRequests: 1, windowMs: 60_000, userId: `bulk-${i}`, operation: "x" })
    }
    assert.ok(rateLimitStoreSize() <= RATE_LIMIT_MAX_KEYS)
  } finally {
    cap.restore()
  }
})
