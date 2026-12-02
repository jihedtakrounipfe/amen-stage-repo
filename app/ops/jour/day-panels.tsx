import { confirmLoadAction } from "@/app/actions/ops-field"
import { formatTnd } from "@/lib/ops/money"
import { OpsDrawer } from "../_components/drawer"
import { OpsForm } from "../_components/form"

/**
 * Étape 1 du vendeur : voir le bon de chargement préparé par le magasin et confirmer qu'il a tout reçu
 * (ou signaler ce qui manque). Le soir, l'arrêté se fait sur ce qu'il a confirmé.
 */
export function LoadReceipt({
  sortieId,
  number,
  vanName,
  receivedAt,
  receiveNote,
  lines,
}: {
  sortieId: string
  number: string
  vanName: string
  receivedAt: string | null
  receiveNote: string | null
  lines: Array<{ name: string; loaded: string; before: string | null }>
}) {
  return (
    <OpsDrawer
      label={receivedAt ? "Voir le bon" : "Vérifier et confirmer"}
      icon="none"
      variant={receivedAt ? "secondary" : "primary"}
      size="sm"
      title={`Chargement ${number}`}
      description={`${vanName} · ${lines.length} article(s). Comptez ce que le magasin vous remet, puis confirmez.`}
    >
      <ul className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
        {lines.map((line) => (
          <li key={line.name} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="block font-medium text-slate-900">{line.name}</span>
              {line.before ? <span className="block text-xs text-slate-500">Déjà dans la voiture : {line.before}</span> : null}
            </span>
            <span className="shrink-0 text-base font-bold tabular-nums text-slate-900">{line.loaded}</span>
          </li>
        ))}
      </ul>
      {receivedAt ? (
        <p className="mt-4 rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          Réception confirmée à {new Date(receivedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" })}.
          {receiveNote ? <span className="mt-1 block text-amber-800">Écart signalé : {receiveNote}</span> : null}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <OpsForm action={confirmLoadAction} submit="✓ J’ai tout reçu" pendingLabel="Confirmation…" big>
            <input type="hidden" name="sortieId" value={sortieId} />
          </OpsForm>
          <details className="rounded-2xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-200">
            <summary className="cursor-pointer text-sm font-semibold text-amber-900">Il manque quelque chose ?</summary>
            <div className="mt-3">
              <OpsForm action={confirmLoadAction} submit="Signaler l’écart et confirmer" tone="neutral">
                <input type="hidden" name="sortieId" value={sortieId} />
                <input type="hidden" name="gap" value="1" />
                <textarea
                  name="note"
                  required
                  rows={3}
                  maxLength={500}
                  placeholder="Ex. 2 cartons d’eau en moins, 1 carton abîmé"
                  className="block w-full rounded-xl border-0 bg-white px-3 py-2.5 text-base ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
                />
              </OpsForm>
            </div>
          </details>
        </div>
      )}
    </OpsDrawer>
  )
}

/** Étape 5 : ce que le vendeur remet au caissier. Le versement est enregistré par le caissier, qui compte. */
export function CashSummary({
  floated,
  cashSales,
  remitted,
  pocket,
  handOverCount,
  handOverTotal,
}: {
  floated: number
  cashSales: number
  remitted: number
  pocket: number
  handOverCount: number
  handOverTotal: number
}) {
  return (
    <OpsDrawer label="Ma caisse" icon="none" variant="secondary" size="sm" title="Ma caisse du jour" description="À remettre au caissier en fin de tournée. Il compte et enregistre le versement : l’étape passe alors au vert.">
      <dl className="divide-y divide-slate-100 rounded-2xl text-sm ring-1 ring-slate-200">
        <div className="flex justify-between px-3 py-2.5">
          <dt className="text-slate-600">Fond de caisse reçu</dt>
          <dd className="font-semibold tabular-nums">{formatTnd(floated)}</dd>
        </div>
        <div className="flex justify-between px-3 py-2.5">
          <dt className="text-slate-600">Espèces encaissées</dt>
          <dd className="font-semibold tabular-nums">{formatTnd(cashSales)}</dd>
        </div>
        <div className="flex justify-between px-3 py-2.5">
          <dt className="text-slate-600">Déjà versé</dt>
          <dd className="font-semibold tabular-nums">− {formatTnd(remitted)}</dd>
        </div>
        <div className="flex justify-between bg-violet-50 px-3 py-3">
          <dt className="font-bold text-violet-900">Espèces à remettre</dt>
          <dd className="text-lg font-bold tabular-nums text-violet-900">{formatTnd(Math.max(0, pocket))}</dd>
        </div>
      </dl>
      {handOverCount ? (
        <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          Remettez aussi {handOverCount} chèque(s) / traite(s) reçus aujourd’hui ({formatTnd(handOverTotal)}).
        </p>
      ) : null}
    </OpsDrawer>
  )
}
