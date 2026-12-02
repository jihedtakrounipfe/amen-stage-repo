"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { audit } from "@/lib/ops/grants"
import { tunisDay } from "@/lib/ops/planning"

function fail(error: unknown) {
  return { ok: false as const, error: error instanceof Error ? error.message : "Action impossible" }
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** Ajoute des clients au planning d'un vendeur pour un jour (doublons ignorés). */
export async function addVisitPlanAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPlanning) throw new Error("Droit insuffisant : planifier les visites")
    const day = String(formData.get("day") || "")
    const sellerUserId = String(formData.get("sellerUserId") || "")
    if (!DAY_RE.test(day)) throw new Error("Jour invalide")
    if (day < tunisDay()) throw new Error("On ne planifie pas un jour passé")
    const ids = [...new Set([...formData.getAll("customerId").map(String), String(formData.get("oneCustomerId") || "")].filter(Boolean))]
    if (!sellerUserId || !ids.length) throw new Error("Choisissez au moins un client")
    const note = String(formData.get("note") || "").trim().slice(0, 191) || null
    const priority = formData.get("priority") === "haute" ? "haute" : "normale"
    const known = await prisma.opsCustomer.findMany({ where: { id: { in: ids }, active: true }, select: { id: true } })
    await prisma.opsVisitPlan.createMany({
      data: known.map((row) => ({ day, sellerUserId, customerId: row.id, note, priority, source: formData.get("source") === "IA" ? "IA" : "MANUEL", createdByUserId: ctx.userId })),
      skipDuplicates: true,
    })
    await audit(ctx.userId, "PLANNING", sellerUserId, { jour: day, clients: known.length })
    revalidatePath("/ops/planning")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function removeVisitPlanAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPlanning) throw new Error("Droit insuffisant")
    await prisma.opsVisitPlan.delete({ where: { id: String(formData.get("id") || "") } })
    revalidatePath("/ops/planning")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Reprend le dernier calendrier de l'IA (voiture → vendeur de la voiture) dans le planning, jours à venir seulement. */
export async function importAiCalendarAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPlanning) throw new Error("Droit insuffisant")
    const report = await prisma.opsAiReport.findFirst({ where: { kind: "CALENDRIER", ...(formData.get("reportId") ? { id: String(formData.get("reportId")) } : {}) }, orderBy: { createdAt: "desc" } })
    if (!report) throw new Error("Aucun calendrier IA : lancez-le dans Conseiller IA → Calendrier de visites")
    const vans = await prisma.opsLocation.findMany({ where: { kind: "VAN" }, select: { id: true, sellerUserId: true } })
    const today = tunisDay()
    const rows: Array<{ day: string; sellerUserId: string; customerId: string; note: string | null; priority: string; source: string; createdByUserId: string }> = []
    const payload = report.payload as { voitures?: Array<{ voitureId?: string; jours?: Array<{ date?: string; objectif?: string; clients?: Array<{ clientId?: string; motif?: string; priorite?: string }> }> }> }
    for (const van of payload.voitures ?? []) {
      const seller = vans.find((row) => row.id === van.voitureId)?.sellerUserId
      if (!seller) continue
      for (const day of van.jours ?? []) {
        if (!day.date || !DAY_RE.test(day.date) || day.date < today) continue
        for (const client of day.clients ?? []) {
          if (!client.clientId) continue
          rows.push({ day: day.date, sellerUserId: seller, customerId: client.clientId, note: (client.motif || day.objectif || "").slice(0, 191) || null, priority: client.priorite === "haute" ? "haute" : "normale", source: "IA", createdByUserId: ctx.userId })
        }
      }
    }
    if (!rows.length) throw new Error("Le calendrier IA ne contient aucun jour à venir")
    const known = new Set((await prisma.opsCustomer.findMany({ where: { id: { in: rows.map((row) => row.customerId) } }, select: { id: true } })).map((row) => row.id))
    const result = await prisma.opsVisitPlan.createMany({ data: rows.filter((row) => known.has(row.customerId)), skipDuplicates: true })
    await audit(ctx.userId, "PLANNING", null, { source: "IA", visites: result.count })
    revalidatePath("/ops/planning")
    revalidatePath("/ops/jour")
    return { ok: true as const, count: result.count }
  } catch (error) {
    return fail(error)
  }
}
