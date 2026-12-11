import { NextResponse } from "next/server"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { askBrain, canUseBrain, runBrainMission } from "@/lib/ops/brain"
import { safeErrorMessage } from "@/lib/api-authz-input"

// Une analyse complète peut prendre une à trois minutes.
export const maxDuration = 300

/** Lance une analyse (kind) ou répond à une question libre. Le résultat est gardé et renvoyé. */
export async function POST(request: Request) {
  let ctx: OpsContext
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  }
  if (!canUseBrain(ctx)) return NextResponse.json({ ok: false, error: "Réservé à la direction et au pilotage" }, { status: 403 })
  const body = (await request.json().catch(() => null)) as {
    kind?: string
    note?: string
    question?: string
    focus?: { productId?: string; supplierId?: string; customerId?: string; vanId?: string; sellerId?: string }
  } | null
  if (!body) return NextResponse.json({ ok: false, error: "Demande illisible" }, { status: 400 })
  try {
    if (body.question) {
      const focus = Object.fromEntries(Object.entries(body.focus ?? {}).filter(([, value]) => typeof value === "string" && value)) as Record<string, string>
      const report = await askBrain(body.question, ctx.userId, focus)
      return NextResponse.json({ ok: true, id: report.id })
    }
    if (body.kind === "CALENDRIER" || body.kind === "ACHATS" || body.kind === "STRATEGIE" || body.kind === "ALERTES" || body.kind === "TRESORERIE") {
      const report = await runBrainMission(body.kind, ctx.userId, typeof body.note === "string" ? body.note.slice(0, 500) : undefined)
      return NextResponse.json({ ok: true, id: report.id })
    }
    return NextResponse.json({ ok: false, error: "Analyse inconnue" }, { status: 400 })
  } catch (error) {
    console.error("ops brain: analyse en echec")
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Analyse impossible") }, { status: 502 })
  }
}
