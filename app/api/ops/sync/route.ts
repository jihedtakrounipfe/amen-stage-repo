import { NextResponse } from "next/server"
import { createSale, type SalePayload } from "@/lib/ops/service"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { applyFieldOps } from "@/lib/ops/field-sync"
import { prisma } from "@/lib/prisma"
import { safeErrorMessage } from "@/lib/api-authz-input"

/**
 * Synchro du téléphone du vendeur : ventes faites hors ligne (`sales`) puis
 * visites et encaissements (`ops`). Chaque élément porte une clé unique : renvoyer
 * deux fois la même file ne crée jamais de doublon.
 */
export async function POST(request: Request) {
  let ctx: OpsContext
  try {
    ctx = await getOpsContext()
    if (!ctx.canSell && ctx.role !== "ADMIN") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 })
    }
  } catch {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as { sales?: SalePayload[]; ops?: unknown[] }
  const applied: string[] = []
  const failed: Array<{ key: string; error: string }> = []

  for (const payload of (body.sales ?? []).slice(0, 200)) {
    const key = payload.idempotencyKey
    if (!key) continue
    try {
      await createSale({ ...payload, idempotencyKey: key }, ctx)
      await prisma.opsSyncInbox.upsert({
        where: { idempotencyKey: key },
        update: { status: "APPLIED", error: null },
        create: { idempotencyKey: key, payload, status: "APPLIED" },
      })
      applied.push(key)
    } catch (error) {
      const message = safeErrorMessage(error, "Vente refusée")
      await prisma.opsSyncInbox.upsert({
        where: { idempotencyKey: key },
        update: { status: "FAILED", error: message.slice(0, 190) },
        create: {
          idempotencyKey: key,
          payload,
          status: "FAILED",
          error: message.slice(0, 190),
        },
      })
      failed.push({ key, error: message })
    }
  }

  if (Array.isArray(body.ops) && body.ops.length) {
    const result = await applyFieldOps(ctx, body.ops)
    applied.push(...result.applied)
    failed.push(...result.failed)
  }

  return NextResponse.json({ applied, failed })
}
