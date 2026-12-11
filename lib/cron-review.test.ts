import assert from "node:assert/strict"
import test from "node:test"
import {
  cronHttpStatus,
  cronReviewQuestion,
  reviewExecutionPlan,
  runIdempotentReview,
  type ReviewStore,
  type StoredReview,
} from "./cron-review"

const now = new Date("2026-12-02T12:00:00.000Z")

function record(overrides: Partial<StoredReview> & Pick<StoredReview, "id" | "state">): StoredReview {
  return {
    createdAt: now,
    ...overrides,
  }
}

test("la cle de revue est le lundi de Tunis", () => {
  assert.equal(cronReviewQuestion(now), "cron:ALERTES:2026-11-30")
})

test("une revue deja terminee est reutilisee", () => {
  const plan = reviewExecutionPlan([record({ id: "done-1", state: "done" })], now)
  assert.deepEqual(plan, { action: "reuse", id: "done-1" })
})

test("une execution fraiche bloque un second passage", () => {
  const plan = reviewExecutionPlan([record({ id: "run-1", state: "running" })], now)
  assert.deepEqual(plan, { action: "wait", id: "run-1" })
})

test("un echec ou un verrou perime autorise une nouvelle execution", () => {
  assert.equal(reviewExecutionPlan([record({ id: "bad", state: "failed" })], now).action, "start")
  const stale = record({
    id: "old",
    state: "running",
    createdAt: new Date(now.getTime() - 16 * 60_000),
  })
  assert.deepEqual(reviewExecutionPlan([stale], now), { action: "takeover", id: "old" })
})

test("un echec interne n est pas masque par un succes HTTP", () => {
  assert.equal(cronHttpStatus({ watchFailed: true, review: "skipped" }), 500)
  assert.equal(cronHttpStatus({ watchFailed: false, review: "failed" }), 500)
  assert.equal(cronHttpStatus({ watchFailed: false, review: "done" }), 200)
  assert.equal(cronHttpStatus({ watchFailed: false, review: "reuse" }), 200)
})

test("deux demandes paralleles ne lancent l execution qu une fois", async () => {
  const rows: StoredReview[] = []
  let executions = 0
  const store: ReviewStore = {
    async find() {
      return rows.map((row) => ({ ...row }))
    },
    async start(question) {
      assert.match(question, /^cron:ALERTES:/)
      const row = record({ id: `lock-${rows.length + 1}`, state: "running" })
      rows.push(row)
      return { id: row.id }
    },
    async claim() {
      return true
    },
    async fail(id) {
      const row = rows.find((item) => item.id === id)
      if (row) row.state = "failed"
    },
    async abandon(id) {
      const index = rows.findIndex((item) => item.id === id)
      if (index >= 0) rows.splice(index, 1)
    },
  }
  const first = runIdempotentReview(store, now, async (id) => {
    executions += 1
    await new Promise((resolve) => setTimeout(resolve, 20))
    const row = rows.find((item) => item.id === id)
    if (row) row.state = "done"
    return { id }
  })
  await new Promise((resolve) => setTimeout(resolve, 5))
  const second = await runIdempotentReview(store, now, async () => {
    executions += 1
    return { id: "unexpected" }
  })
  const done = await first
  assert.equal(done.action, "done")
  assert.equal(second.action, "wait")
  assert.equal(executions, 1)
})

test("une execution qui echoue est marquee et peut etre relancee", async () => {
  const rows: StoredReview[] = []
  const store: ReviewStore = {
    async find() {
      return rows.map((row) => ({ ...row }))
    },
    async start() {
      const row = record({ id: "lock", state: "running" })
      rows.push(row)
      return { id: row.id }
    },
    async claim(id) {
      const row = rows.find((item) => item.id === id)
      if (!row || row.state === "running") return false
      row.state = "running"
      row.createdAt = now
      return true
    },
    async fail(id) {
      const row = rows.find((item) => item.id === id)
      if (row) row.state = "failed"
    },
    async abandon() {},
  }
  const failed = await runIdempotentReview(store, now, async () => {
    throw new Error("modele indisponible: cle sk-secret")
  })
  assert.equal(failed.action, "failed")
  assert.equal(rows[0]?.state, "failed")
  const retried = await runIdempotentReview(store, now, async (id) => {
    const row = rows.find((item) => item.id === id)
    if (row) row.state = "done"
    return { id }
  })
  assert.equal(retried.action, "done")
})
