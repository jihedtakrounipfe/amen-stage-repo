import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { formatTnd } from "@/lib/ops/money"
import { formatUnits } from "@/lib/ops/packaging"
import { shortValue } from "@/lib/ops/transfers"
import { cancelTransferAction, createTransferAction, receiveTransferAction, rejectTransferAction, settleTransferAction } from "@/app/actions/ops-transfer"
import { Field, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDangerSubmit } from "../_components/row-actions"
import { OpsBadge, OpsCard } from "../_components/ui"
import { TransferEntry, TransferReceive } from "../_components/transfer-entry"

const STATUS: Record<string, { label: string; tone: "neutral" | "good" | "warn" | "danger" | "accent" | "info" }> = {
  SENT: { label: "En transit", tone: "info" },
  RECEIVED: { label: "Reçu", tone: "good" },
  ECART: { label: "Écart à régler", tone: "warn" },
  CLOSED: { label: "Écart réglé", tone: "neutral" },
  REJECTED: { label: "Refusé", tone: "danger" },
  CANCELLED: { label: "Annulé", tone: "neutral" },
}

/** Dépôts et magasins, avec ceux dont le compte est responsable du stock. */
async function transferPlaces(ctx: OpsContext) {
  const [places, assigned] = await Promise.all([
    prisma.opsLocation.findMany({ where: { active: true, kind: { in: ["DEPOT", "SHOP"] } }, select: { id: true, name: true, kind: true }, orderBy: { name: "asc" } }),
    prisma.opsUserLocation.findMany({ where: { userId: ctx.userId }, select: { locationId: true } }).catch(() => [] as Array<{ locationId: string }>),
  ])
  const all = ctx.role === "ADMIN" || (ctx.canStock && ctx.seeAllStock)
  const mine = new Set(assigned.map((row) => row.locationId))
  return places.map((place) => ({ id: place.id, name: `${place.name} · ${place.kind === "SHOP" ? "magasin" : "dépôt"}`, responsible: all || (ctx.canStock && mine.has(place.id)) }))
}

/** Bouton « Bon de transfert » (en-tête de la page Stock). */
export async function NewTransferButton({ ctx }: { ctx: OpsContext }) {
  const places = await transferPlaces(ctx)
  const sources = places.filter((place) => place.responsible).map((place) => place.id)
  const [products, stocks] = await Promise.all([
    prisma.opsProduct.findMany({ where: { active: true }, select: { id: true, name: true, sku: true, unitsPerCarton: true }, orderBy: { name: "asc" } }),
    prisma.opsStock.findMany({ where: { locationId: { in: sources } }, select: { productId: true, locationId: true, onHand: true, reserved: true } }),
  ])
  return (
    <OpsDrawer label="Bon de transfert" variant="secondary" icon="none" title="Bon de transfert" description="Plusieurs articles d’un dépôt ou magasin vers un autre. La marchandise n’entre à l’arrivée qu’une fois comptée par son responsable.">
      <OpsForm action={createTransferAction} submit="Envoyer le transfert">
        <TransferEntry
          places={places}
          products={products.map((product) => ({ id: product.id, name: product.name, sku: product.sku, per: Math.max(1, product.unitsPerCarton) }))}
          stocks={stocks.map((row) => ({ productId: row.productId, locationId: row.locationId, free: row.onHand - row.reserved }))}
        />
      </OpsForm>
    </OpsDrawer>
  )
}

export async function pendingTransfersFor(ctx: OpsContext) {
  const places = await transferPlaces(ctx).catch(() => [])
  const mine = places.filter((place) => place.responsible).map((place) => place.id)
  if (!mine.length) return 0
  return prisma.opsTransfer.count({ where: { status: "SENT", toId: { in: mine } } }).catch(() => 0)
}

/** Onglet « Transferts » : à recevoir, écarts à régler, historique. */
export async function TransfersPanel({ ctx, printHref }: { ctx: OpsContext; printHref: (id: string) => string }) {
  const places = await transferPlaces(ctx)
  const responsible = new Set(places.filter((place) => place.responsible).map((place) => place.id))
  const visible = ctx.role === "ADMIN" || ctx.seeAllStock || ctx.canFinance ? undefined : [...new Set([...responsible, ...ctx.locationIds])]
  const transfers = await prisma.opsTransfer.findMany({
    where: {
      ...(visible ? { OR: [{ fromId: { in: visible } }, { toId: { in: visible } }, { createdByUserId: ctx.userId }] } : {}),
    },
    include: { from: { select: { name: true } }, to: { select: { name: true } }, lines: { include: { product: { select: { name: true, unitsPerCarton: true } } } } },
    orderBy: { createdAt: "desc" },
    take: 150,
  })
  const userIds = [...new Set(transfers.flatMap((row) => [row.createdByUserId, row.receivedByUserId, row.settledByUserId]).filter((value): value is string => Boolean(value)))]
  const people = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } })
  const who = (id: string | null) => {
    const person = people.find((row) => row.id === id)
    return person?.name || person?.email?.split("@")[0] || "—"
  }
  const when = (date: Date | null) => (date ? date.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", dateStyle: "short", timeStyle: "short" }) : "")
  const canSettle = ctx.role === "ADMIN" || ctx.canFinance

  const toReceive = transfers.filter((row) => row.status === "SENT" && responsible.has(row.toId))
  const gaps = transfers.filter((row) => row.status === "ECART")

  const card = (row: (typeof transfers)[number]) => {
    const status = STATUS[row.status] ?? { label: row.status, tone: "neutral" as const }
    const lost = row.lines.reduce((sum, line) => sum + shortValue(line, line.product.unitsPerCarton), 0)
    return (
      <OpsCard key={row.id}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">
              {row.number} <span className="font-normal text-slate-500">· {row.from.name} → {row.to.name}</span>
            </p>
            <p className="text-xs text-slate-500">
              Envoyé par {who(row.createdByUserId)} le {when(row.sentAt)}
              {row.receivedAt ? ` · ${row.status === "CANCELLED" ? "annulé" : row.status === "REJECTED" ? "refusé" : "reçu"} par ${who(row.receivedByUserId)} le ${when(row.receivedAt)}` : ""}
              {row.settledAt ? ` · écart réglé par ${who(row.settledByUserId)} (${row.settlement === "BACK" ? "remis au départ" : "perte"})` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OpsBadge tone={status.tone}>{status.label}</OpsBadge>
            <a href={printHref(row.id)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-violet-700 hover:underline">
              Imprimer
            </a>
          </div>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {row.lines.map((line) => {
            const short = line.qtyReceived != null ? line.qtySent - line.qtyReceived : 0
            return (
              <li key={line.id} className="flex justify-between gap-3">
                <span className="truncate">{line.product.name}</span>
                <span className="shrink-0 tabular-nums text-slate-600">
                  {formatUnits(line.qtySent, line.product)}
                  {short > 0 ? <span className="font-semibold text-amber-700"> · manque {formatUnits(short, line.product)}</span> : null}
                </span>
              </li>
            )
          })}
        </ul>
        {row.note || row.receiveNote || row.settleNote ? (
          <p className="mt-2 text-xs text-slate-500">{[row.note, row.receiveNote, row.settleNote].filter(Boolean).join(" · ")}</p>
        ) : null}
        {lost > 0 && ctx.canSeeCosts ? <p className="mt-1 text-xs font-semibold text-amber-800">Valeur du manque : {formatTnd(lost)}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {row.status === "SENT" && responsible.has(row.toId) ? (
            <>
              <OpsDrawer label="Compter et recevoir" size="sm" icon="none" title={`Réception ${row.number}`} description={`Comptez ce qui est arrivé à ${row.to.name}. Seul ce qui est compté entre en stock.`}>
                <OpsForm action={receiveTransferAction} submit="Valider la réception">
                  <input type="hidden" name="id" value={row.id} />
                  <TransferReceive lines={row.lines.map((line) => ({ id: line.id, name: line.product.name, per: Math.max(1, line.product.unitsPerCarton), qtySent: line.qtySent }))} />
                </OpsForm>
              </OpsDrawer>
              <OpsDrawer label="Refuser" size="sm" icon="none" variant="secondary" title={`Refuser ${row.number}`} description="Toute la marchandise revient au départ.">
                <OpsForm action={rejectTransferAction} submit="Refuser le transfert" tone="danger">
                  <input type="hidden" name="id" value={row.id} />
                  <Field label="Raison du refus">
                    <input name="note" required className={fieldClass} />
                  </Field>
                </OpsForm>
              </OpsDrawer>
            </>
          ) : null}
          {row.status === "SENT" && (row.createdByUserId === ctx.userId || responsible.has(row.fromId)) ? (
            <OpsDangerSubmit action={cancelTransferAction} id={row.id} label="Annuler l’envoi" confirm={`Annuler ${row.number} ? La marchandise revient à ${row.from.name}.`} />
          ) : null}
          {row.status === "ECART" && canSettle ? (
            <OpsDrawer label="Régler l’écart" size="sm" icon="none" title={`Écart ${row.number}`} description="Marchandise retrouvée : elle revient au départ. Sinon, la perte est constatée.">
              <OpsForm action={settleTransferAction} submit="Régler l’écart">
                <input type="hidden" name="id" value={row.id} />
                <Field label="Règlement">
                  <select name="mode" className={fieldClass} defaultValue="LOSS">
                    <option value="LOSS">Perte constatée (le manque sort du stock)</option>
                    <option value="BACK">Retrouvé : remettre le manque au départ</option>
                  </select>
                </Field>
                <Field label="Explication">
                  <input name="note" required className={fieldClass} />
                </Field>
              </OpsForm>
            </OpsDrawer>
          ) : null}
        </div>
      </OpsCard>
    )
  }

  return (
    <div className="space-y-4">
      {toReceive.length ? (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">À recevoir chez vous ({toReceive.length})</p>
          {toReceive.map(card)}
        </section>
      ) : null}
      {gaps.length ? (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Écarts à régler ({gaps.length})</p>
          {gaps.map(card)}
        </section>
      ) : null}
      <section className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Tous les transferts</p>
        {transfers.filter((row) => !toReceive.includes(row) && !gaps.includes(row)).map(card)}
        {!transfers.length ? <p className="text-sm text-slate-500">Aucun transfert pour l’instant.</p> : null}
      </section>
    </div>
  )
}
