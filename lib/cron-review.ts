const WEEKDAY_OFFSET: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
}

export const REVIEW_STALE_MS = 15 * 60_000

export type StoredReview = {
  id: string
  createdAt: Date
  state: "running" | "failed" | "done"
}

export type ReviewPlan =
  | { action: "reuse"; id: string }
  | { action: "wait"; id: string }
  | { action: "takeover"; id: string }
  | { action: "start" }

export type ReviewStore = {
  find(question: string): Promise<StoredReview[]>
  start(question: string): Promise<{ id: string }>
  claim(id: string, now: Date): Promise<boolean>
  fail(id: string): Promise<void>
  abandon(id: string): Promise<void>
}

export type ReviewOutcome =
  | { action: "reuse" | "wait" | "done"; id: string }
  | { action: "failed" }

export function tunisWeekStart(now: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Tunis",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    }).formatToParts(now).map((part) => [part.type, part.value])
  )
  const offset = WEEKDAY_OFFSET[parts.weekday] ?? 0
  const civil = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)))
  civil.setUTCDate(civil.getUTCDate() - offset)
  const month = String(civil.getUTCMonth() + 1).padStart(2, "0")
  const day = String(civil.getUTCDate()).padStart(2, "0")
  return `${civil.getUTCFullYear()}-${month}-${day}`
}

export function cronReviewQuestion(now: Date): string {
  return `cron:ALERTES:${tunisWeekStart(now)}`
}

export function reviewState(engine: string | null | undefined): StoredReview["state"] {
  if (engine === "en-cours") return "running"
  if (engine === "echec") return "failed"
  return "done"
}

export function reviewExecutionPlan(records: StoredReview[], now: Date, staleMs = REVIEW_STALE_MS): ReviewPlan {
  const done = records.filter((record) => record.state === "done").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  if (done[0]) return { action: "reuse", id: done[0].id }
  const running = records.filter((record) => record.state === "running")
  const fresh = running.find((record) => now.getTime() - record.createdAt.getTime() < staleMs)
  if (fresh) return { action: "wait", id: fresh.id }
  const stale = [...running].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
  if (stale) return { action: "takeover", id: stale.id }
  return { action: "start" }
}

export function cronHttpStatus(input: { watchFailed: boolean; review: "skipped" | ReviewOutcome["action"] }): number {
  if (input.watchFailed || input.review === "failed") return 500
  return 200
}

function earliestRunning(records: StoredReview[]): StoredReview | undefined {
  return records
    .filter((record) => record.state === "running")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id))[0]
}

export async function runIdempotentReview(
  store: ReviewStore,
  now: Date,
  execute: (id: string) => Promise<{ id: string }>
): Promise<ReviewOutcome> {
  const question = cronReviewQuestion(now)
  const plan = reviewExecutionPlan(await store.find(question), now)
  if (plan.action === "reuse") return { action: "reuse", id: plan.id }
  if (plan.action === "wait") return { action: "wait", id: plan.id }

  let id = plan.action === "takeover" ? plan.id : ""
  if (plan.action === "takeover") {
    if (!(await store.claim(plan.id, now))) return { action: "wait", id: plan.id }
  } else {
    const lock = await store.start(question)
    const winner = earliestRunning(await store.find(question))
    if (winner && winner.id !== lock.id) {
      await store.abandon(lock.id)
      return { action: "wait", id: winner.id }
    }
    id = lock.id
  }

  try {
    const report = await execute(id)
    return { action: "done", id: report.id }
  } catch {
    await store.fail(id)
    return { action: "failed" }
  }
}
