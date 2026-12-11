import assert from "node:assert/strict"
import test from "node:test"
import { requireBearer } from "./bearer-secret"
import { cronStepFailure } from "./cron-watch"

const SECRET = "cron-secret-de-test-32-chars"

test("le cron refuse un secret absent, court ou incorrect", () => {
  assert.equal(requireBearer(null, SECRET), "rejected")
  assert.equal(requireBearer("Bearer " + SECRET, ""), "rejected")
  assert.equal(requireBearer("Bearer " + SECRET, "court"), "rejected")
  assert.equal(requireBearer("Bearer " + "x".repeat(32), SECRET), "rejected")
})

test("le cron accepte le secret configure", () => {
  assert.equal(requireBearer("Bearer " + SECRET, SECRET), "accepted")
})

test("un echec interne du cron ne renvoie pas le message d exception", () => {
  const leaked = "PrismaClientInitializationError: can't reach database"
  const body = JSON.stringify({ ok: true, veille: cronStepFailure() })
  assert.equal(body.includes(leaked), false)
  assert.equal(body.includes("echec"), true)
  assert.equal(body.includes("Prisma"), false)
})
