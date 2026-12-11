import assert from "node:assert/strict"
import test from "node:test"
import {
  clientIp,
  isLocked,
  lockTransition,
  LOGIN_LIMITS,
  LOGIN_LOCK_MS,
  LockoutUnavailable,
  nextFailure,
  snapshotLocked,
} from "./login-throttle"

const now = new Date("2026-12-02T12:00:00.000Z")

test("une base ou une table illisible bloque la connexion", async () => {
  await assert.rejects(
    isLocked([{ kind: "email", value: "a@b.c" }], { read: async () => { throw new Error("table loginThrottle missing") } }),
    LockoutUnavailable
  )
})

test("le seuil d e-mail et d adresse IP reste inchange", () => {
  assert.equal(LOGIN_LIMITS.email, 5)
  assert.equal(LOGIN_LIMITS.ip, 20)
  let email = null as ReturnType<typeof nextFailure> | null
  for (let attempt = 0; attempt < 4; attempt += 1) email = nextFailure(email, now, LOGIN_LIMITS.email)
  assert.equal(email?.lockedUntil, null)
  email = nextFailure(email, now, LOGIN_LIMITS.email)
  assert.equal(email?.failures, 5)
  assert.ok(email?.lockedUntil)
  assert.equal(snapshotLocked(email, now), true)
  let ip = null as ReturnType<typeof nextFailure> | null
  for (let attempt = 0; attempt < LOGIN_LIMITS.ip; attempt += 1) ip = nextFailure(ip, now, LOGIN_LIMITS.ip)
  assert.equal(ip?.failures, 20)
  assert.equal(snapshotLocked({ lockedUntil: null }, now), false)
  assert.equal(snapshotLocked({ lockedUntil: new Date(now.getTime() - LOGIN_LOCK_MS) }, now), false)
})

test("le verrou n est signale qu une fois, au franchissement du seuil", () => {
  let row = null as ReturnType<typeof nextFailure> | null
  const transitions: number[] = []
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    const next = nextFailure(row, now, LOGIN_LIMITS.email)
    if (lockTransition(row, next, now)) transitions.push(attempt)
    row = next
  }
  assert.deepEqual(transitions, [LOGIN_LIMITS.email])
  const expired = { failures: 5, firstAt: new Date(now.getTime() - LOGIN_LOCK_MS * 2), lockedUntil: new Date(now.getTime() - 1) }
  assert.equal(lockTransition(expired, nextFailure(expired, now, LOGIN_LIMITS.email), now), false)
})

test("l adresse IP reste lue sur x-forwarded-for puis x-real-ip", () => {
  assert.equal(clientIp(new Request("http://x.test", { headers: { "x-forwarded-for": "192.0.2.1, 10.0.0.1" } })), "192.0.2.1")
  assert.equal(clientIp(new Request("http://x.test", { headers: { "x-real-ip": "192.0.2.2" } })), "192.0.2.2")
  assert.equal(clientIp(null), "")
})

test("une connexion sous le seuil n est pas bloquee", async () => {
  const locked = await isLocked([{ kind: "email", value: "a@b.c" }], {
    read: async () => [{ lockedUntil: null }],
  })
  assert.equal(locked, false)
})
