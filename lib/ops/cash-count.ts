import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { OPS_ACCOUNTS } from "@/lib/ops/config"
import { isCopiedPayment, tnDayRange } from "@/lib/ops/live"
import { monthKey } from "@/lib/ops/service"

/** Comptes de l'arrêté de caisse vendeur (à valider par le comptable). */
export const CASH_GAP_ACCOUNTS = {
  /** Écart en attente de décision. */
  pending: "471",
  /** Manque à la charge du vendeur (retenu sur sa paie). */
  staff: OPS_ACCOUNTS.staff,
  /** Manque pris en perte par la société. */
  loss: "658",
  /** Excès gardé en produit. */
  income: "758",
} as const

/** Mouvement encore valable (les mouvements annulés restent pour la trace mais ne comptent plus). */
export const LIVE_MOVE = { cancelledAt: null }

import { countGap, pocketOf } from "@/lib/ops/cash-math"
export { countGap, pocketOf }

/** Espèces que le vendeur doit rendre aujourd'hui (même calcul que la caisse et « Ma journée »). */
export async function sellerCashDue(sellerUserId: string, at = new Date()) {
  const day = tnDayRange(at)
  const [moves, payments] = await Promise.all([
    prisma.opsCashMove.findMany({ where: { sellerUserId, createdAt: { gte: day.from, lt: day.to }, ...LIVE_MOVE }, select: { kind: true, amountMillimes: true } }),
    prisma.opsPayment.findMany({
      where: { paidAt: { gte: day.from, lt: day.to }, method: "CASH", document: { sellerUserId, status: { not: "CANCELLED" }, kind: { not: "AVOIR" } } },
      select: { amountMillimes: true, paidAt: true, document: { select: { sourceDocumentId: true, createdAt: true } } },
    }),
  ])
  const cash = payments.filter((payment) => !isCopiedPayment(payment, payment.document)).reduce((sum, payment) => sum + payment.amountMillimes, 0)
  return { expected: pocketOf(moves, cash), cash, moves }
}

function assertCashier(ctx: { canCash: boolean; role: string }) {
  if (!ctx.canCash && ctx.role !== "ADMIN") throw new Error("Réservé à la caisse")
}

function assertDirector(ctx: { canFinance: boolean; role: string }) {
  if (!ctx.canFinance && ctx.role !== "ADMIN") throw new Error("Décision réservée à la direction ou au comptable")
}

/**
 * Arrêté de caisse : le caissier compte l'argent rendu par le vendeur.
 * Le versement enregistre ce qui est compté ; l'écart éventuel (manque ou excès) est noté avec son motif,
 * mis en attente (compte 471) et décidé ensuite par la direction.
 */
export async function countSellerCash(input: { sellerUserId: string; countedMillimes: number; reason?: string | null; note?: string | null }) {
  const ctx = await getOpsContext()
  assertCashier(ctx)
  const counted = Math.round(input.countedMillimes)
  if (!Number.isFinite(counted) || counted < 0) throw new Error("Montant compté invalide")
  const { expected } = await sellerCashDue(input.sellerUserId)
  const gap = countGap(expected, counted)
  const reason = input.reason?.trim().slice(0, 500) || null
  if (gap !== 0 && !reason) throw new Error(`Écart de ${(gap / 1000).toFixed(3)} TND : indiquez le motif (le directeur le verra)`)
  if (counted === 0 && gap === 0) throw new Error("Rien à verser")
  const month = monthKey()
  return prisma.$transaction(async (tx) => {
    const created: string[] = []
    if (counted > 0) {
      const move = await tx.opsCashMove.create({
        data: { kind: "REMITTANCE", amountMillimes: counted, sellerUserId: input.sellerUserId, expectedMillimes: expected, note: input.note?.trim() || "Arrêté de caisse", createdBy: ctx.userId },
      })
      created.push(move.id)
      await tx.opsLedgerLine.createMany({
        data: [
          { month, account: OPS_ACCOUNTS.cash, label: "Versement vendeur (compté)", debitMillimes: counted, creditMillimes: 0, ref: move.id },
          { month, account: OPS_ACCOUNTS.sellerCash, label: "Caisse vendeur", debitMillimes: 0, creditMillimes: counted, ref: move.id },
        ],
      })
    }
    if (gap !== 0) {
      const amount = Math.abs(gap)
      const shortage = gap < 0
      const move = await tx.opsCashMove.create({
        data: {
          kind: shortage ? "SHORTAGE" : "SURPLUS",
          amountMillimes: amount,
          sellerUserId: input.sellerUserId,
          expectedMillimes: expected,
          note: reason,
          gapStatus: "PENDING",
          createdBy: ctx.userId,
        },
      })
      created.push(move.id)
      await tx.opsLedgerLine.createMany({
        data: shortage
          ? [
              { month, account: CASH_GAP_ACCOUNTS.pending, label: "Manque de caisse vendeur (à décider)", debitMillimes: amount, creditMillimes: 0, ref: move.id },
              { month, account: OPS_ACCOUNTS.sellerCash, label: "Caisse vendeur", debitMillimes: 0, creditMillimes: amount, ref: move.id },
            ]
          : [
              { month, account: OPS_ACCOUNTS.sellerCash, label: "Caisse vendeur", debitMillimes: amount, creditMillimes: 0, ref: move.id },
              { month, account: CASH_GAP_ACCOUNTS.pending, label: "Excès de caisse vendeur (à décider)", debitMillimes: 0, creditMillimes: amount, ref: move.id },
            ],
      })
    }
    return { expected, counted, gap, ids: created }
  })
}

export const GAP_DECISIONS = {
  SHORTAGE: [
    { value: "SELLER", label: "À la charge du vendeur", hint: "Retenu sur sa paie (compte du personnel)." },
    { value: "COMPANY", label: "Perte pour la société", hint: "Passé en charge." },
  ],
  SURPLUS: [
    { value: "INCOME", label: "Gardé par la société", hint: "Passé en produit." },
    { value: "RETURNED", label: "Rendu au vendeur", hint: "Sorti de la caisse société." },
  ],
} as const

/** Décision de la direction sur un manque ou un excès. */
export async function decideCashGap(input: { id: string; decision: string; note?: string | null }) {
  const ctx = await getOpsContext()
  assertDirector(ctx)
  const move = await prisma.opsCashMove.findUnique({ where: { id: input.id } })
  if (!move || (move.kind !== "SHORTAGE" && move.kind !== "SURPLUS")) throw new Error("Écart introuvable")
  if (move.cancelledAt) throw new Error("Écart annulé")
  if (move.gapStatus !== "PENDING") throw new Error("Écart déjà décidé")
  const allowed = GAP_DECISIONS[move.kind as "SHORTAGE" | "SURPLUS"].map((item) => item.value as string)
  if (!allowed.includes(input.decision)) throw new Error("Décision invalide")
  const amount = move.amountMillimes
  const target =
    input.decision === "SELLER" ? CASH_GAP_ACCOUNTS.staff : input.decision === "COMPANY" ? CASH_GAP_ACCOUNTS.loss : input.decision === "INCOME" ? CASH_GAP_ACCOUNTS.income : OPS_ACCOUNTS.cash
  const month = monthKey()
  await prisma.$transaction([
    prisma.opsCashMove.update({
      where: { id: move.id },
      data: { gapStatus: input.decision, decidedByUserId: ctx.userId, decidedAt: new Date(), decisionNote: input.note?.trim().slice(0, 500) || null },
    }),
    prisma.opsLedgerLine.createMany({
      data:
        move.kind === "SHORTAGE"
          ? [
              { month, account: target, label: input.decision === "SELLER" ? "Manque de caisse à la charge du vendeur" : "Manque de caisse (perte)", debitMillimes: amount, creditMillimes: 0, ref: move.id },
              { month, account: CASH_GAP_ACCOUNTS.pending, label: "Écart de caisse décidé", debitMillimes: 0, creditMillimes: amount, ref: move.id },
            ]
          : [
              { month, account: CASH_GAP_ACCOUNTS.pending, label: "Écart de caisse décidé", debitMillimes: amount, creditMillimes: 0, ref: move.id },
              { month, account: target, label: input.decision === "INCOME" ? "Excès de caisse (produit)" : "Excès rendu au vendeur", debitMillimes: 0, creditMillimes: amount, ref: move.id },
            ],
    }),
  ])
  const { audit } = await import("@/lib/ops/grants")
  await audit(ctx.userId, "CAISSE_ECART_DECIDE", move.id, { type: move.kind, montant: amount, decision: input.decision, vendeur: move.sellerUserId, note: input.note || null })
}

/**
 * Annule un mouvement de caisse saisi par erreur (versement, fond, dépense, écart non décidé) :
 * les écritures sont contre-passées, le mouvement reste visible avec le motif et l'auteur.
 */
export async function cancelCashMove(input: { id: string; reason: string }) {
  const ctx = await getOpsContext()
  assertDirector(ctx)
  const reason = input.reason.trim().slice(0, 500)
  if (!reason) throw new Error("Indiquez le motif de l'annulation")
  const move = await prisma.opsCashMove.findUnique({ where: { id: input.id } })
  if (!move) throw new Error("Mouvement introuvable")
  if (move.cancelledAt) throw new Error("Déjà annulé")
  if (move.gapStatus && move.gapStatus !== "PENDING") throw new Error("Écart déjà décidé : il ne s'annule plus")
  const lines = await prisma.opsLedgerLine.findMany({ where: { ref: move.id } })
  const month = monthKey()
  await prisma.$transaction([
    prisma.opsCashMove.update({ where: { id: move.id }, data: { cancelledAt: new Date(), cancelledByUserId: ctx.userId, cancelReason: reason } }),
    prisma.opsLedgerLine.createMany({
      data: lines.map((line) => ({
        month,
        account: line.account,
        label: `Annulation : ${line.label}`,
        debitMillimes: line.creditMillimes,
        creditMillimes: line.debitMillimes,
        ref: move.id,
      })),
    }),
  ])
  const { audit } = await import("@/lib/ops/grants")
  await audit(ctx.userId, "CAISSE_ANNULATION", move.id, { type: move.kind, montant: move.amountMillimes, vendeur: move.sellerUserId, motif: reason })
}
