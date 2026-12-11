import assert from "node:assert/strict"
import test from "node:test"
import { isSensitiveKey, redact, redactString, REDACTED, safeErrorSummary } from "./log-redaction"

// Hors règles Gitleaks (jwt / generic-api-key) : header eyJ* sans payload eyJ*, jeton basse entropie.
const JWT = "eyJ0ZXN0LXJlZGFjdC1maXh0.fixturepayloadxxxxx.fixturesignaturexx"
const SHARE_TOKEN = "sharetokentestfixtureaaaa0001xxx"
const SECRETS = [
  "alice@example.com",
  "S3cr3t-P@ss!",
  JWT,
  SHARE_TOKEN,
  "4111111111111111",
  "203.0.113.42",
  "+216 98 765 432",
  "0123456789abcdef0123456789abcdef",
  "dbpass",
]

function assertNoSecret(output: string) {
  for (const secret of SECRETS) assert.equal(output.includes(secret), false, `fuite : ${secret} dans ${output}`)
}

test("les cles sensibles sont masquees y compris imbriquees", () => {
  const out = redact({
    user: { id: "u1", email: "alice@example.com", profile: { phone: "+216 98 765 432" } },
    password: "S3cr3t-P@ss!",
    headers: { Authorization: `Bearer ${JWT}`, cookie: "authjs.session-token=abc", "x-forwarded-for": "203.0.113.42" },
    list: [{ accessToken: SHARE_TOKEN }, { apiKey: "k" }],
    ok: "visible",
  }) as Record<string, any>
  assert.equal(out.password, REDACTED)
  assert.equal(out.user.email, REDACTED)
  assert.equal(out.user.profile.phone, REDACTED)
  assert.equal(out.headers.Authorization, REDACTED)
  assert.equal(out.headers.cookie, REDACTED)
  assert.equal(out.headers["x-forwarded-for"], REDACTED)
  assert.equal(out.list[0].accessToken, REDACTED)
  assert.equal(out.ok, "visible")
  assert.equal(out.user.id, "u1")
  assertNoSecret(JSON.stringify(out))
})

test("les motifs sensibles sont masques dans le texte libre", () => {
  const text = [
    "login alice@example.com failed",
    `Authorization: Bearer ${JWT}`,
    `jwt ${JWT}`,
    `GET /share/${SHARE_TOKEN}?download=true`,
    `https://x.test/cb?token=${SHARE_TOKEN}&code=abc123&page=2`,
    "carte 4111 1111 1111 1111",
    "client 203.0.113.42",
    "tel +216 98 765 432",
    "hex 0123456789abcdef0123456789abcdef",
    "mysql://root:dbpass@db:3306/app",
  ].join(" | ")
  const out = redactString(text)
  assertNoSecret(out)
  assert.ok(out.includes("[EMAIL]"))
  assert.ok(out.includes("[JWT]"))
  assert.ok(out.includes("Bearer [REDACTED]"))
  assert.ok(out.includes("page=2"))
  assert.ok(out.includes("[CARD]"))
  assert.ok(out.includes("[IP]"))
})

test("URLs Vercel Blob et credentials nestes sont masques", () => {
  const blobPath = "clients/alice@example.com/contrat-secret.pdf"
  const blobUrl = `https://abc123.public.blob.vercel-storage.com/${blobPath}?token=${SHARE_TOKEN}`
  const apiUrl = `https://blob.vercel-storage.com/${blobPath}`
  const out = redact({
    message: `upload failed ${blobUrl}`,
    downloadUrl: blobUrl,
    nested: { blobUrl: apiUrl, ok: "visible" },
    url: new URL(blobUrl),
  }) as Record<string, any>
  assert.equal(out.downloadUrl, REDACTED)
  assert.equal(out.nested.blobUrl, REDACTED)
  assert.equal(out.nested.ok, "visible")
  assert.equal(out.url, "[BLOB_URL]")
  const serialized = JSON.stringify(out)
  assert.equal(serialized.includes("blob.vercel-storage.com"), false)
  assert.equal(serialized.includes(blobPath), false)
  assert.equal(serialized.includes(SHARE_TOKEN), false)
  assert.equal(serialized.includes("alice@example.com"), false)
  assert.ok(redactString(`fetch ${blobUrl}`).includes("[BLOB_URL]"))
})

test("les erreurs Prisma ne sortent ni message brut ni donnees", () => {
  const error = Object.assign(
    new Error(`Invalid prisma.user.findUnique() invocation: { where: { email: "alice@example.com", token: "${SHARE_TOKEN}" } }`),
    { code: "P2025" },
  )
  const out = JSON.stringify(redact({ error, nested: { cause: error } }))
  assertNoSecret(out)
  assert.ok(out.includes("P2025"))
  assert.deepEqual(safeErrorSummary(error), { error_name: "Error", error_code: "P2025" })
  assert.equal(JSON.stringify(safeErrorSummary(error)).includes("alice"), false)
})

test("les structures cycliques, profondes et volumineuses sont bornees", () => {
  const cyclic: Record<string, unknown> = { a: 1 }
  cyclic.self = cyclic
  assert.equal((redact(cyclic) as Record<string, unknown>).self, "[Circular]")
  let deep: Record<string, unknown> = { v: "x" }
  for (let i = 0; i < 20; i += 1) deep = { child: deep }
  assert.ok(JSON.stringify(redact(deep)).includes("[Truncated]"))
  const long = redactString("a".repeat(10_000))
  assert.ok(long.length < 2100)
  const big = redact(Array.from({ length: 500 }, (_, i) => i)) as unknown[]
  assert.equal(big.length, 51)
})

test("detection des cles sensibles", () => {
  for (const key of ["password", "newPassword", "client_access_token", "Set-Cookie", "x-real-ip", "ip", "AUTH_SECRET", "userEmail"]) {
    assert.equal(isSensitiveKey(key), true, key)
  }
  for (const key of ["id", "role", "route", "status", "description", "code"]) {
    assert.equal(isSensitiveKey(key), false, key)
  }
})
