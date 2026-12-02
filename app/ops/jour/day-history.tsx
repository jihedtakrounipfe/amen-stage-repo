import { prisma } from "@/lib/prisma"
import { formatTnd } from "@/lib/ops/money"
import { documentKind, paymentMethod } from "@/lib/ops/labels"
import { OpsCard } from "../_components/ui"
import { PrintSaleButton } from "../_components/ticket-printer"

const OUTCOME: Record<string, string> = {
  SALE: "vente",
  ORDER: "commande",
  NOSALE: "pas de vente",
  SKIPPED: "passé",
  CLOSED: "fermé",
  COLLECTION: "encaissement",
}
const time = (date: Date) => date.toLocaleTimeString("fr-FR", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" })

type Entry = { at: Date; kind: "sale" | "payment" | "visit" | "cash"; title: string; detail: string; amount?: number; tone?: "rose" | "amber"; saleId?: string }

/**
 * Historique des opérations du vendeur aujourd'hui (le plus récent en haut) : ventes, encaissements de créances,
 * passages chez les clients, versements de caisse. Une vente peut être réimprimée d'ici.
 */
export async function DayHistory({ userId, from, to, printBase }: { userId: string; from: Date; to: Date; printBase: string }) {
  const [docs, collections, stops, moves] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { sellerUserId: userId, createdAt: { gte: from, lt: to }, NOT: { kind: "INVOICE", sourceDocumentId: { not: null } } },
      select: { id: true, number: true, kind: true, status: true, totalMillimes: true, paidMillimes: true, createdAt: true, customer: { select: { name: true } }, payments: { select: { method: true, amountMillimes: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.opsPayment.findMany({
      where: { paidAt: { gte: from, lt: to }, method: { notIn: ["CREDIT"] }, document: { sellerUserId: userId, createdAt: { lt: from } } },
      select: { paidAt: true, method: true, amountMillimes: true, document: { select: { number: true, customer: { select: { name: true } } } } },
    }),
    prisma.opsTourStop.findMany({
      where: { visitedAt: { gte: from, lt: to }, tour: { sellerUserId: userId } },
      select: { visitedAt: true, outcome: true, label: true, customer: { select: { name: true } } },
    }),
    prisma.opsCashMove.findMany({ where: { sellerUserId: userId, createdAt: { gte: from, lt: to }, cancelledAt: null }, select: { kind: true, amountMillimes: true, createdAt: true } }),
  ])
  const entries: Entry[] = [
    ...docs.map((doc) => {
      const methods = [...new Set(doc.payments.filter((payment) => payment.amountMillimes > 0 || payment.method !== "CASH").map((payment) => paymentMethod(payment.method)))]
      const rest = doc.totalMillimes - doc.paidMillimes
      return {
        at: doc.createdAt,
        kind: "sale" as const,
        title: `${documentKind(doc.kind)} ${doc.number}${doc.status === "CANCELLED" ? " (annulé)" : ""}`,
        detail: [doc.customer?.name || "Comptoir", methods.join(" + ") || "Espèces", rest > 0 && doc.status !== "CANCELLED" ? `reste ${formatTnd(rest)}` : ""].filter(Boolean).join(" · "),
        amount: doc.kind === "AVOIR" ? -doc.totalMillimes : doc.totalMillimes,
        tone: doc.status === "CANCELLED" ? ("rose" as const) : rest > 0 ? ("amber" as const) : undefined,
        saleId: doc.status === "CANCELLED" ? undefined : doc.id,
      }
    }),
    ...collections.map((payment) => ({
      at: payment.paidAt,
      kind: "payment" as const,
      title: `Encaissement ${paymentMethod(payment.method).toLowerCase()}`,
      detail: `${payment.document.customer?.name || "Client"} · pièce ${payment.document.number}`,
      amount: payment.amountMillimes,
    })),
    ...stops.map((stop) => ({
      at: stop.visitedAt as Date,
      kind: "visit" as const,
      title: `Passage : ${stop.customer?.name || stop.label}`,
      detail: stop.outcome ? OUTCOME[stop.outcome] ?? stop.outcome : "pointé",
    })),
    ...moves.map((move) => ({
      at: move.createdAt,
      kind: "cash" as const,
      title:
        move.kind === "REMITTANCE"
          ? "Versement de caisse"
          : move.kind === "FLOAT"
            ? "Fonds de caisse reçu"
            : move.kind === "SHORTAGE"
              ? "Manque constaté à l’arrêté de caisse"
              : move.kind === "SURPLUS"
                ? "Excès constaté à l’arrêté de caisse"
                : move.kind === "PETTY"
                  ? "Petite dépense"
                  : "Mouvement de caisse",
      detail: "",
      amount: move.amountMillimes,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime())

  const dot = { sale: "bg-violet-500", payment: "bg-emerald-500", visit: "bg-sky-500", cash: "bg-amber-500" }
  return (
    <OpsCard className="p-5">
      <details open={entries.length > 0 && entries.length <= 12}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-slate-900">Mes opérations du jour</h2>
          <span className="text-xs text-slate-500">
            {docs.filter((doc) => doc.status !== "CANCELLED").length} vente(s) · {collections.length} encaissement(s) · {stops.length} passage(s)
          </span>
        </summary>
        <ol className="mt-3 space-y-1">
          {entries.map((entry, index) => (
            <li key={index} className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
              <span className="w-11 shrink-0 pt-0.5 text-xs tabular-nums text-slate-400">{time(entry.at)}</span>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[entry.kind]}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-800">{entry.title}</span>
                {entry.detail ? <span className={`block truncate text-xs ${entry.tone === "rose" ? "text-rose-600" : entry.tone === "amber" ? "text-amber-700" : "text-slate-500"}`}>{entry.detail}</span> : null}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {entry.amount != null ? <span className="text-sm font-semibold tabular-nums text-slate-800">{formatTnd(entry.amount)}</span> : null}
                {entry.saleId ? <PrintSaleButton id={entry.saleId} systemUrl={`${printBase}/ventes/${entry.saleId}/print?format=thermal`} /> : null}
              </span>
            </li>
          ))}
          {!entries.length ? <li className="py-2 text-sm text-slate-400">Rien pour l’instant aujourd’hui. Les ventes faites sans réseau apparaissent ici une fois envoyées.</li> : null}
        </ol>
      </details>
    </OpsCard>
  )
}
