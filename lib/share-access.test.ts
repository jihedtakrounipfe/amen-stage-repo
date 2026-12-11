import assert from "node:assert/strict"
import test from "node:test"
import { passwordFromJsonBody, safeShareFailure, shareCookieUnlocks, sharePageModel } from "./share-access"

test("le mot de passe de partage vient du corps JSON", () => {
  assert.equal(passwordFromJsonBody({ password: "bleu-horizon" }), "bleu-horizon")
  assert.equal(passwordFromJsonBody({ password: 12 }), "")
  assert.equal(passwordFromJsonBody(null), "")
})

test("une erreur interne ne reprend pas le message d exception", () => {
  const leaked = "PrismaClientKnownRequestError: table documentShare missing"
  assert.equal(safeShareFailure().includes("Prisma"), false)
  assert.equal(safeShareFailure().includes(leaked), false)
})

test("la page publique ne recoit pas l URL de stockage", () => {
  const model = sharePageModel({
    publicToken: "token-public",
    expiresAt: null,
    downloadLimit: 3,
    downloadCount: 1,
    password: "secret-hash",
    document: { name: "contrat.pdf", mimeType: "application/pdf", url: "https://blob.vercel-storage.com/secret" },
  })
  const serialized = JSON.stringify(model)
  assert.equal(serialized.includes("blob.vercel-storage.com"), false)
  assert.equal(serialized.includes("secret-hash"), false)
  assert.equal("url" in model.document, false)
})

test("seul le cookie signe apres verification ouvre le partage", async () => {
  const secret = "auth-secret-de-test-32"
  const { shareUnlockToken } = await import("./share-access")
  const cookie = await shareUnlockToken("token-public", secret)
  assert.equal(await shareCookieUnlocks("token-public", cookie ?? undefined, secret), true)
  assert.equal(await shareCookieUnlocks("token-public", "autre", secret), false)
  assert.equal(await shareCookieUnlocks("token-public", cookie ?? undefined, "court"), false)
})

test("le cookie de deverrouillage expire et ne sert qu a son partage", async () => {
  const secret = "auth-secret-de-test-32"
  const { shareUnlockToken, SHARE_UNLOCK_MAX_AGE_SECONDS } = await import("./share-access")
  const now = Date.parse("2026-12-03T10:00:00.000Z")
  const cookie = (await shareUnlockToken("token-a", secret, { now })) ?? undefined
  assert.equal(await shareCookieUnlocks("token-a", cookie, secret, { now: now + 60_000 }), true)
  assert.equal(await shareCookieUnlocks("token-a", cookie, secret, { now: now + SHARE_UNLOCK_MAX_AGE_SECONDS * 1000 }), false)
  assert.equal(await shareCookieUnlocks("token-b", cookie, secret, { now }), false)
  const forged = cookie?.replace(/^\d+/, String(Math.floor(now / 1000) + 600))
  assert.equal(await shareCookieUnlocks("token-a", forged, secret, { now }), false)
  const farFuture = cookie?.replace(/^\d+/, "99999999999")
  assert.equal(await shareCookieUnlocks("token-a", farFuture, secret, { now }), false)
  assert.equal(await shareCookieUnlocks("token-a", "pas-un-cookie", secret, { now }), false)
})

test("changer le mot de passe du partage revoque le cookie lie a l ancien", async () => {
  const secret = "auth-secret-de-test-32"
  const { shareUnlockToken } = await import("./share-access")
  const cookie = (await shareUnlockToken("token-a", secret, { binding: "$2a$10$ancien" })) ?? undefined
  assert.equal(await shareCookieUnlocks("token-a", cookie, secret, { binding: "$2a$10$ancien" }), true)
  assert.equal(await shareCookieUnlocks("token-a", cookie, secret, { binding: "$2a$10$nouveau" }), false)
})
