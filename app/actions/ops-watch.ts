"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { audit } from "@/lib/ops/grants"

function fail(error: unknown) {
  return { ok: false as const, error: error instanceof Error ? error.message : "Action impossible" }
}

/**
 * Décision sur une anomalie de la veille :
 * - JUSTIFIEE : masquée tant qu'elle ne change pas (motif obligatoire) ;
 * - REPORTEE : masquée jusqu'à la date choisie ;
 * - ANNULEE : la décision précédente est levée, l'anomalie redevient active.
 */
export async function decideAnomalyAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (ctx.role !== "ADMIN" && !ctx.canInsights && !ctx.canFinance) throw new Error("Réservé à la direction et au pilotage")
    const key = String(formData.get("key") || "").slice(0, 191)
    const fingerprint = String(formData.get("fingerprint") || "").slice(0, 191)
    const status = String(formData.get("status") || "")
    if (!key || !["JUSTIFIEE", "REPORTEE", "ANNULEE"].includes(status)) throw new Error("Décision inconnue")
    const reason = String(formData.get("reason") || "").trim().slice(0, 191)
    if (status === "JUSTIFIEE" && !reason) throw new Error("Indiquez pourquoi c'est justifié (gardé dans le journal)")
    const days = Math.min(90, Math.max(1, Number(formData.get("days") || 7)))
    const until = status === "REPORTEE" ? new Date(Date.now() + days * 86_400_000) : null
    await prisma.opsWatchDecision.create({ data: { key, fingerprint, status, until, reason: reason || null, userId: ctx.userId } })
    await audit(ctx.userId, "ALERTE_DECISION", key, { decision: status, motif: reason || null, jusquau: until?.toISOString().slice(0, 10) ?? null })
    revalidatePath("/ops/conseiller")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}
