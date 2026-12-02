/**
 * Opérations terrain faites hors ligne (sans réseau) puis envoyées à la synchro.
 * Fonctions pures : validation des opérations et heure réelle de l'opération.
 */

export const OFFLINE_MAX_AGE_MS = 7 * 86_400_000

export const VISIT_OUTCOMES = ["SALE", "ORDER", "COLLECTION", "NOSALE", "CLOSED", "SKIPPED"] as const
export type VisitOutcome = (typeof VISIT_OUTCOMES)[number]

export const FIELD_PAY_METHODS = ["CASH", "CHECK", "TRAITE", "TRANSFER"] as const
export type FieldPayMethod = (typeof FIELD_PAY_METHODS)[number]

export type VisitOp = {
  kind: "VISIT"
  key: string
  at: number
  stopId?: string | null
  customerId?: string | null
  outcome: VisitOutcome
  lat?: number | null
  lng?: number | null
  note?: string | null
}

export type PaymentOp = {
  kind: "PAYMENT"
  key: string
  at: number
  documentId: string
  customerId?: string | null
  method: FieldPayMethod
  amountMillimes: number
  reference?: string | null
  dueDate?: string | null
}

export type FieldOp = VisitOp | PaymentOp

/**
 * Heure réelle d'une opération faite hors ligne : on garde l'heure du téléphone,
 * sauf si elle est dans le futur (horloge fausse) ou trop ancienne (plus de 7 jours).
 */
export function opTime(at: unknown, now = new Date()): Date {
  const value = typeof at === "string" ? Date.parse(at) : typeof at === "number" ? at : Number.NaN
  if (!Number.isFinite(value)) return now
  if (value > now.getTime() + 5 * 60_000) return now
  if (value < now.getTime() - OFFLINE_MAX_AGE_MS) return now
  return new Date(Math.min(value, now.getTime()))
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : null
}

function coord(value: unknown, limit: number) {
  const number = typeof value === "number" ? value : typeof value === "string" && value ? Number(value) : Number.NaN
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null
}

/** Valide une opération reçue du téléphone. Renvoie l'opération propre ou un message d'erreur. */
export function parseFieldOp(raw: unknown): { ok: true; op: FieldOp } | { ok: false; key: string | null; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, key: null, error: "Opération illisible" }
  const row = raw as Record<string, unknown>
  const key = text(row.key, 100)
  if (!key) return { ok: false, key: null, error: "Clé manquante" }
  const at = typeof row.at === "number" ? row.at : Date.now()

  if (row.kind === "VISIT") {
    const outcome = row.outcome as VisitOutcome
    if (!VISIT_OUTCOMES.includes(outcome)) return { ok: false, key, error: "Résultat de visite inconnu" }
    const stopId = text(row.stopId, 60)
    const customerId = text(row.customerId, 60)
    if (!stopId && !customerId) return { ok: false, key, error: "Visite sans client" }
    return {
      ok: true,
      op: { kind: "VISIT", key, at, stopId, customerId, outcome, lat: coord(row.lat, 90), lng: coord(row.lng, 180), note: text(row.note, 500) },
    }
  }

  if (row.kind === "PAYMENT") {
    const documentId = text(row.documentId, 60)
    if (!documentId) return { ok: false, key, error: "Document manquant" }
    const method = row.method as FieldPayMethod
    if (!FIELD_PAY_METHODS.includes(method)) return { ok: false, key, error: "Mode de paiement inconnu" }
    const amount = typeof row.amountMillimes === "number" ? Math.round(row.amountMillimes) : Number.NaN
    if (!Number.isFinite(amount) || amount <= 0) return { ok: false, key, error: "Montant invalide" }
    const dueDate = text(row.dueDate, 10)
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { ok: false, key, error: "Date d'échéance invalide" }
    return {
      ok: true,
      op: {
        kind: "PAYMENT",
        key,
        at,
        documentId,
        customerId: text(row.customerId, 60),
        method,
        amountMillimes: amount,
        reference: text(row.reference, 120),
        dueDate,
      },
    }
  }

  return { ok: false, key, error: "Type d'opération inconnu" }
}

/** Reste dû d'un document après les encaissements encore en attente dans le téléphone. */
export function openAfterPending(
  doc: { id: string; totalMillimes: number; paidMillimes: number },
  pending: Array<Pick<PaymentOp, "documentId" | "amountMillimes" | "method" | "dueDate">>,
  today = new Date().toISOString().slice(0, 10),
) {
  const queued = pending
    .filter((op) => op.documentId === doc.id)
    .filter((op) => op.method === "CASH" || op.method === "TRANSFER" || !op.dueDate || op.dueDate <= today)
    .reduce((sum, op) => sum + op.amountMillimes, 0)
  return Math.max(0, doc.totalMillimes - doc.paidMillimes - queued)
}
