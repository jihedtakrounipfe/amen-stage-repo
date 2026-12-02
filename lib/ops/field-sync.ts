import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { assertFlag, type OpsContext } from "@/lib/ops/context"
import { canSeeCustomer } from "@/lib/ops/access"
import { addPayment } from "@/lib/ops/service"
import { opTime, parseFieldOp, type PaymentOp, type VisitOp } from "@/lib/ops/field-ops"
import { tnDayRange } from "@/lib/ops/live"

/** Une opération « en cours » depuis plus longtemps que ça est considérée comme abandonnée. */
const STALE_PENDING_MS = 2 * 60_000

async function vanFor(ctx: OpsContext) {
  const { currentVan } = await import("@/lib/ops/vans")
  const { van } = await currentVan(ctx)
  if (van) return van
  const own = await prisma.opsLocation.findFirst({ where: { kind: "VAN", active: true, sellerUserId: ctx.userId } })
  if (own) return own
  const shared = await prisma.opsLocation.findFirst({ where: { kind: "VAN", active: true, sellerUserId: null } })
  if (shared) return shared
  const any = await prisma.opsLocation.findFirst({ where: { active: true }, orderBy: { kind: "asc" } })
  if (!any) throw new Error("Aucun emplacement de stock pour créer la tournée")
  return any
}

/** Pointage d'une visite, avec l'heure et la position GPS réelles du passage. */
export async function applyVisitOp(ctx: OpsContext, op: VisitOp) {
  assertFlag(ctx.canSell || ctx.role === "ADMIN")
  const at = opTime(op.at)
  let stop: { id: string; customerId: string | null; outcome: string | null } | null = null

  if (op.stopId) {
    const found = await prisma.opsTourStop.findUnique({ where: { id: op.stopId }, include: { tour: true } })
    if (!found) throw new Error("Arrêt de tournée introuvable")
    if (found.tour.sellerUserId !== ctx.userId && ctx.role !== "ADMIN" && !ctx.seeAllClients) {
      throw new Error("Cette tournée n'est pas la vôtre")
    }
    stop = found
  } else if (op.customerId) {
    const customer = await prisma.opsCustomer.findUnique({ where: { id: op.customerId } })
    if (!customer) throw new Error("Client introuvable")
    const allowed = canSeeCustomer({
      seeAll: ctx.seeAllClients,
      sellerUserId: ctx.userId,
      customerSellerUserId: customer.sellerUserId,
      customerZoneId: customer.zoneId,
      zoneIds: ctx.zoneIds,
      categories: ctx.categories,
      customerCategory: customer.category,
    })
    if (!allowed) throw new Error("Ce client n'est pas dans votre zone")

    // Tournée du jour du passage (heure de Tunis) : on la crée si le vendeur n'en avait pas.
    const day = tnDayRange(at)
    let tour = await prisma.opsTour.findFirst({
      where: { sellerUserId: ctx.userId, date: { gte: day.from, lt: day.to }, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
    })
    if (!tour) {
      const van = await vanFor(ctx)
      const label = new Date(at.getTime() + 3_600_000).toLocaleDateString("fr-FR", { timeZone: "UTC" })
      tour = await prisma.opsTour.create({
        data: {
          name: `Tournée ${label}`,
          sellerUserId: ctx.userId,
          locationId: van.id,
          date: new Date(day.from.getTime() + 12 * 3_600_000),
          status: "IN_PROGRESS",
          startedAt: at,
        },
      })
    }
    stop = await prisma.opsTourStop.findFirst({ where: { tourId: tour.id, customerId: customer.id } })
    if (!stop) {
      const count = await prisma.opsTourStop.count({ where: { tourId: tour.id } })
      stop = await prisma.opsTourStop.create({
        data: {
          tourId: tour.id,
          customerId: customer.id,
          label: customer.name,
          lat: customer.lat ?? op.lat ?? 0,
          lng: customer.lng ?? op.lng ?? 0,
          sort: count,
          status: "PLANNED",
        },
      })
    }
  }
  if (!stop) throw new Error("Visite sans client")

  // Une vente déjà enregistrée sur ce passage n'est pas remplacée par « sans vente ».
  const outcome = stop.outcome === "SALE" && op.outcome !== "SKIPPED" ? "SALE" : op.outcome
  await prisma.opsTourStop.update({
    where: { id: stop.id },
    data: {
      status: outcome === "SKIPPED" ? "SKIPPED" : "VISITED",
      visitedAt: at,
      outcome,
      note: op.note ?? undefined,
      checkInLat: op.lat ?? null,
      checkInLng: op.lng ?? null,
    },
  })
  if (stop.customerId && outcome !== "SKIPPED") {
    await prisma.opsCustomer.updateMany({
      where: { id: stop.customerId, OR: [{ lastVisitAt: null }, { lastVisitAt: { lt: at } }] },
      data: { lastVisitAt: at },
    })
  }
}

/** Encaissement d'un crédit client, daté à l'heure réelle de l'encaissement. */
export async function applyPaymentOp(op: PaymentOp) {
  await addPayment(
    op.documentId,
    { method: op.method, amountMillimes: op.amountMillimes, dueDate: op.dueDate || null, reference: op.reference || undefined },
    { paidAt: opTime(op.at) },
  )
}

/**
 * Réserve une clé : une opération ne s'applique qu'une seule fois, même si le téléphone
 * l'envoie deux fois (réseau coupé au mauvais moment, deux onglets…).
 */
async function claim(key: string, payload: unknown): Promise<"claimed" | "applied" | "busy"> {
  try {
    await prisma.opsSyncInbox.create({ data: { idempotencyKey: key, payload: payload as Prisma.InputJsonValue, status: "PENDING" } })
    return "claimed"
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error
  }
  const existing = await prisma.opsSyncInbox.findUnique({ where: { idempotencyKey: key } })
  if (!existing) return "busy"
  if (existing.status === "APPLIED") return "applied"
  const retry = await prisma.opsSyncInbox.updateMany({
    where: {
      idempotencyKey: key,
      OR: [{ status: "FAILED" }, { status: "PENDING", createdAt: { lt: new Date(Date.now() - STALE_PENDING_MS) } }],
    },
    data: { status: "PENDING", error: null, createdAt: new Date() },
  })
  return retry.count === 1 ? "claimed" : "busy"
}

export async function applyFieldOps(ctx: OpsContext, raws: unknown[]) {
  const applied: string[] = []
  const failed: Array<{ key: string; error: string }> = []
  for (const raw of raws.slice(0, 200)) {
    const parsed = parseFieldOp(raw)
    if ("error" in parsed) {
      if (parsed.key) failed.push({ key: parsed.key, error: parsed.error })
      continue
    }
    const { op } = parsed
    const state = await claim(op.key, op)
    if (state === "applied") {
      applied.push(op.key)
      continue
    }
    if (state === "busy") continue
    try {
      if (op.kind === "VISIT") await applyVisitOp(ctx, op)
      else await applyPaymentOp(op)
      await prisma.opsSyncInbox.update({ where: { idempotencyKey: op.key }, data: { status: "APPLIED", error: null } })
      applied.push(op.key)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur"
      await prisma.opsSyncInbox.update({ where: { idempotencyKey: op.key }, data: { status: "FAILED", error: message.slice(0, 190) } })
      failed.push({ key: op.key, error: message })
    }
  }
  return { applied, failed }
}
