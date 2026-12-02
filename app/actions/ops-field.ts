"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { createCustomerReturn } from "@/lib/ops/service"
import { closeSortie, createSortie, paySupplierPurchase, recordCashMove, returnVanStock, returnVanStockLines } from "@/lib/ops/field"
import { tndToMillimes } from "@/lib/ops/money"
import { assertCustomerAccess } from "@/lib/ops/guards"
import { returnSourceOf, returnSourcesOf } from "@/lib/ops/returns-data"

function fail(error: unknown) {
  return { ok: false as const, error: error instanceof Error ? error.message : "Action impossible" }
}

export async function sortieAction(formData: FormData) {
  try {
    const merged = new Map<string, number>()
    for (const slot of ["", "2", "3", "4", "5", "6", "7", "8"]) {
      const productId = String(formData.get(`productId${slot}`) || "")
      const qty = Number(formData.get(`qty${slot}`) || 0)
      if (!productId || qty <= 0) continue
      merged.set(productId, (merged.get(productId) || 0) + qty)
    }
    const sortie = await createSortie({
      vanId: String(formData.get("vanId")),
      depotId: String(formData.get("depotId")),
      tourId: String(formData.get("tourId") || "") || null,
      note: String(formData.get("note") || "") || null,
      lines: [...merged.entries()].map(([productId, qty]) => ({ productId, qty })),
    })
    revalidatePath("/ops/sortie")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/stock")
    return { ok: true as const, id: sortie.id, number: sortie.number }
  } catch (error) {
    return fail(error)
  }
}

type SortieLinesPayload = { vanId: string; depotId: string; note?: string | null; lines: Array<{ productId: string; qty: number }> }

/** Chargement de la voiture depuis l'écran « Chargement » (nombre d'articles libre). */
export async function loadVanAction(payload: SortieLinesPayload) {
  try {
    const sortie = await createSortie({
      vanId: String(payload.vanId),
      depotId: String(payload.depotId),
      note: payload.note?.trim() || null,
      lines: (payload.lines ?? []).map((line) => ({ productId: String(line.productId), qty: Number(line.qty) })),
    })
    revalidatePath("/ops/sortie")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/stock")
    return { ok: true as const, id: sortie.id, number: sortie.number }
  } catch (error) {
    return fail(error)
  }
}

/** Retour de plusieurs articles de la voiture au dépôt. */
export async function returnVanLinesAction(payload: SortieLinesPayload) {
  try {
    const count = await returnVanStockLines({
      vanId: String(payload.vanId),
      depotId: String(payload.depotId),
      lines: (payload.lines ?? []).map((line) => ({ productId: String(line.productId), qty: Number(line.qty) })),
    })
    revalidatePath("/ops/sortie")
    revalidatePath("/ops/stock")
    revalidatePath("/ops/jour")
    return { ok: true as const, count }
  } catch (error) {
    return fail(error)
  }
}

export async function closeSortieAction(formData: FormData) {
  try {
    const counted: Record<string, number> = {}
    for (const [key, value] of formData.entries()) {
      if (!key.startsWith("count_")) continue
      counted[key.slice(6)] = Number(value)
    }
    await closeSortie(String(formData.get("sortieId")), counted)
    revalidatePath("/ops/sortie")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Relève : arrêté du bon de l'autre vendeur (comptage) puis bon de reprise à mon nom. */
export async function takeOverVanAction(formData: FormData) {
  try {
    const counted: Record<string, number> = {}
    for (const [key, value] of formData.entries()) {
      if (!key.startsWith("count_")) continue
      counted[key.slice(6)] = Number(value)
    }
    const { takeOverVan } = await import("@/lib/ops/field")
    const sortie = await takeOverVan({ vanId: String(formData.get("vanId")), counted })
    for (const path of ["/ops/sortie", "/ops/jour", "/ops/stock", "/ops/terrain"]) revalidatePath(path)
    return { ok: true as const, id: sortie.id, number: sortie.number }
  } catch (error) {
    return fail(error)
  }
}

export async function returnVanAction(formData: FormData) {
  try {
    await returnVanStock({
      productId: String(formData.get("productId")),
      vanId: String(formData.get("vanId")),
      depotId: String(formData.get("depotId")),
      qty: Number(formData.get("qty")),
    })
    revalidatePath("/ops/sortie")
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Le vendeur confirme avoir reçu le chargement préparé par le magasin (ou signale un écart). */
export async function confirmLoadAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const sortie = await prisma.opsSortie.findUnique({ where: { id: String(formData.get("sortieId")) }, select: { id: true, sellerUserId: true, receivedAt: true } })
    if (!sortie) throw new Error("Bon de chargement introuvable")
    if (sortie.sellerUserId !== ctx.userId && ctx.role !== "ADMIN") throw new Error("Ce bon n'est pas à votre nom")
    if (sortie.receivedAt) throw new Error("Réception déjà confirmée")
    const gap = formData.get("gap") === "1"
    const note = String(formData.get("note") || "").trim().slice(0, 500) || null
    if (gap && !note) throw new Error("Écrivez ce qui manque ou ce qui ne va pas")
    await prisma.opsSortie.update({
      where: { id: sortie.id },
      data: { receivedAt: new Date(), receivedByUserId: ctx.userId, receiveNote: gap ? note : null },
    })
    revalidatePath("/ops/jour")
    revalidatePath("/ops/sortie")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Arrêté de caisse : le caissier compte l'argent rendu par le vendeur (écart avec motif). */
export async function cashCountAction(formData: FormData) {
  try {
    const { countSellerCash } = await import("@/lib/ops/cash-count")
    const result = await countSellerCash({
      sellerUserId: String(formData.get("sellerUserId") || ""),
      countedMillimes: tndToMillimes(Number(String(formData.get("counted") || "0").replace(",", "."))),
      reason: String(formData.get("reason") || "") || null,
      note: String(formData.get("note") || "") || null,
    })
    revalidatePath("/ops/tresorerie")
    revalidatePath("/ops/jour")
    revalidatePath("/ops")
    return { ok: true as const, gap: result.gap }
  } catch (error) {
    return fail(error)
  }
}

/** Décision de la direction sur un manque ou un excès de caisse. */
export async function cashGapDecisionAction(formData: FormData) {
  try {
    const { decideCashGap } = await import("@/lib/ops/cash-count")
    await decideCashGap({ id: String(formData.get("id")), decision: String(formData.get("decision") || ""), note: String(formData.get("note") || "") || null })
    revalidatePath("/ops/tresorerie")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Annulation d'un mouvement de caisse saisi par erreur (motif obligatoire, écritures contre-passées). */
export async function cancelCashMoveAction(formData: FormData) {
  try {
    const { cancelCashMove } = await import("@/lib/ops/cash-count")
    await cancelCashMove({ id: String(formData.get("id")), reason: String(formData.get("reason") || "") })
    revalidatePath("/ops/tresorerie")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function cashMoveAction(formData: FormData) {
  try {
    await recordCashMove({
      kind: String(formData.get("kind") || "REMITTANCE") as "FLOAT" | "REMITTANCE" | "BANK_DEPOSIT" | "PETTY",
      amountMillimes: tndToMillimes(Number(formData.get("amount"))),
      sellerUserId: String(formData.get("sellerUserId") || "") || null,
      reference: String(formData.get("reference") || "") || null,
      note: String(formData.get("note") || "") || null,
    })
    revalidatePath("/ops/tresorerie")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/compta")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function paySupplierAction(formData: FormData) {
  try {
    await paySupplierPurchase({
      purchaseId: String(formData.get("purchaseId")),
      grossMillimes: tndToMillimes(Number(formData.get("amount"))),
      applyRas: formData.get("ras") !== "0",
      method: String(formData.get("method") || "TRANSFER"),
      reference: String(formData.get("reference") || "") || null,
    })
    revalidatePath("/ops/echeances")
    revalidatePath("/ops/achats")
    revalidatePath("/ops/fiscal")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function visitRuleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell && !ctx.seeAllClients) throw new Error("Droit insuffisant")
    await assertCustomerAccess(ctx, String(formData.get("customerId")))
    const weekday = String(formData.get("weekday") || "")
    await prisma.opsVisitRule.create({
      data: {
        customerId: String(formData.get("customerId")),
        productId: String(formData.get("productId") || "") || null,
        cadence: String(formData.get("cadence") || "EVERY_N_DAYS"),
        everyDays: Number(formData.get("everyDays") || 7),
        weekday: weekday ? Number(weekday) : null,
        qty: formData.get("qty") ? Number(formData.get("qty")) : null,
        note: String(formData.get("note") || "") || null,
      },
    })
    revalidatePath("/ops/clients")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/tournees")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function stopVisitRuleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell && !ctx.seeAllClients) throw new Error("Droit insuffisant")
    await prisma.opsVisitRule.update({
      where: { id: String(formData.get("id")) },
      data: { active: false },
    })
    revalidatePath("/ops/clients")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function customerReturnAction(formData: FormData) {
  try {
    const doc = await createCustomerReturn({
      customerId: String(formData.get("customerId") || "") || null,
      locationId: String(formData.get("locationId")),
      sourceDocumentId: String(formData.get("sourceDocumentId") || "") || null,
      cashRefund: formData.get("cashRefund") === "1",
      lines: [
        {
          productId: String(formData.get("productId")),
          qty: Number(formData.get("qty")),
        },
      ],
    })
    revalidatePath("/ops/ventes")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/stock")
    return { ok: true as const, number: doc.number }
  } catch (error) {
    return fail(error)
  }
}

/** Pièces d'un client sur lesquelles faire un avoir. */
export async function returnSourcesAction(customerId: string) {
  try {
    const ctx = await getOpsContext()
    return { ok: true as const, docs: await returnSourcesOf(ctx, customerId) }
  } catch (error) {
    return fail(error)
  }
}

/** Lignes encore retournables d'une pièce. */
export async function returnSourceAction(documentId: string) {
  try {
    const ctx = await getOpsContext()
    return { ok: true as const, source: await returnSourceOf(ctx, documentId) }
  } catch (error) {
    return fail(error)
  }
}

/** Avoir complet : plusieurs lignes, pièce d'origine, état des articles, motif. */
export async function returnAction(payload: {
  customerId?: string | null
  locationId: string
  sourceDocumentId?: string | null
  cashRefund: boolean
  reason?: string | null
  note?: string | null
  lines: Array<{ productId: string; qty: number; unit?: "CARTON" | "UNIT"; packSize?: number; unitHtMillimes?: number; restock?: boolean }>
}) {
  try {
    const doc = await createCustomerReturn({ ...payload, channel: payload.sourceDocumentId ? null : "BUREAU" })
    revalidatePath("/ops/ventes")
    revalidatePath("/ops/jour")
    revalidatePath("/ops/stock")
    revalidatePath("/ops/echeances")
    return { ok: true as const, id: doc.id, number: doc.number }
  } catch (error) {
    return fail(error)
  }
}
