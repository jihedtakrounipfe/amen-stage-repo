import { NextResponse } from "next/server"
import { saveWatchSnapshot } from "@/lib/ops/watch"
import { runBrainMission } from "@/lib/ops/brain"

export const maxDuration = 300

/**
 * Tâche automatique de la nuit (Vercel Cron, 6 h à Tunis) :
 * - chaque jour : veille calculée par l'application (anomalies, échéances, trésorerie), gardée en mémoire ;
 * - le lundi : revue des alertes et prévisions par l'IA (une fois par semaine pour limiter le coût).
 * Protégée par CRON_SECRET (Vercel l'envoie dans l'en-tête Authorization).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Non autorisé" }, { status: 401 })
  }
  const result: Record<string, unknown> = {}
  try {
    const watch = await saveWatchSnapshot("system")
    result.veille = { anomalies: watch.anomalies.length, hautes: watch.anomalies.filter((row) => row.gravite === "haute").length }
  } catch (error) {
    result.veille = { erreur: error instanceof Error ? error.message : "échec" }
  }
  const tunisDay = new Date().toLocaleDateString("en-US", { timeZone: "Africa/Tunis", weekday: "short" })
  if (tunisDay === "Mon" || new URL(request.url).searchParams.get("ia") === "1") {
    try {
      const report = await runBrainMission("ALERTES", "system", "Revue automatique du lundi")
      result.ia = { id: report.id }
    } catch (error) {
      result.ia = { erreur: error instanceof Error ? error.message : "échec" }
    }
  }
  return NextResponse.json({ ok: true, ...result })
}
