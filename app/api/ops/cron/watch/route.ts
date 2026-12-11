import { NextResponse } from "next/server"
import { requireBearer } from "@/lib/bearer-secret"
import { prismaReviewStore } from "@/lib/cron-review-store"
import { cronHttpStatus, cronReviewQuestion, runIdempotentReview } from "@/lib/cron-review"
import { cronStepFailure } from "@/lib/cron-watch"
import { saveWatchSnapshot } from "@/lib/ops/watch"
import { runBrainMission } from "@/lib/ops/brain"
import { logSecurityEvent, requestIp } from "@/lib/security-events"

export const maxDuration = 300

/**
 * Tâche automatique de la nuit (Vercel Cron, 6 h à Tunis) :
 * - chaque jour : veille calculée par l'application ;
 * - une seule revue IA ALERTES par semaine de Tunis, même si la tâche est relancée.
 * Protégée par CRON_SECRET.
 */
export async function GET(request: Request) {
  if (requireBearer(request.headers.get("authorization"), process.env.CRON_SECRET) !== "accepted") {
    logSecurityEvent({
      event: "cron.auth_failure",
      outcome: "denied",
      reason: "bearer_rejected",
      route: "/api/ops/cron/watch",
      ip: requestIp(request),
      method: "GET",
      status: 401,
    })
    return NextResponse.json({ ok: false, error: "Non autorisé" }, { status: 401 })
  }
  const now = new Date()
  const result: Record<string, unknown> = {}
  let watchFailed = false
  try {
    const watch = await saveWatchSnapshot("system")
    result.veille = { anomalies: watch.anomalies.length, hautes: watch.anomalies.filter((row) => row.gravite === "haute").length }
  } catch {
    console.error("cron watch: veille en echec")
    watchFailed = true
    result.veille = cronStepFailure()
  }

  const tunisDay = now.toLocaleDateString("en-US", { timeZone: "Africa/Tunis", weekday: "short" })
  const reviewDue = tunisDay === "Mon" || new URL(request.url).searchParams.get("ia") === "1"
  let review: "skipped" | "done" | "reuse" | "wait" | "failed" = "skipped"
  if (reviewDue) {
    const question = cronReviewQuestion(now)
    const outcome = await runIdempotentReview(prismaReviewStore(), now, (id) =>
      runBrainMission("ALERTES", "system", "Revue automatique du lundi", { id, question })
    )
    review = outcome.action
    result.ia = outcome.action === "failed" ? cronStepFailure() : { id: outcome.id, reprise: outcome.action === "reuse" }
  }

  const status = cronHttpStatus({ watchFailed, review })
  if (status === 500) {
    return NextResponse.json({ ok: false, error: "echec", ...result }, { status: 500 })
  }
  return NextResponse.json({ ok: true, ...result })
}
