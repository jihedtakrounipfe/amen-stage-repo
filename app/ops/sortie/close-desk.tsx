"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, ClipboardCheck } from "lucide-react"
import { closeSortieAction, takeOverVanAction } from "@/app/actions/ops-field"
import { formatUnits } from "@/lib/ops/packaging"
import { CartonStepper } from "../_components/pack-qty"

export type CloseLine = {
  productId: string
  name: string
  loaded: number
  sold: number
  free: number
  back: number
  expected: number
  unitValue: number
  /** Pièces par carton (quantités en pièces). */
  per?: number
}

/**
 * Arrêté du soir : pour chaque article, ce qui devrait rester (chargé − vendu − gratuit − rendu)
 * et ce qui est compté. L'écart apparaît tout de suite, ligne par ligne.
 */
const fmt = (line: CloseLine, pieces: number) => formatUnits(pieces, { unitsPerCarton: line.per })

export function CloseDesk({
  sortieId,
  number,
  openedAt,
  lines,
  showValue,
  takeover,
}: {
  sortieId: string
  number: string
  openedAt: string
  lines: CloseLine[]
  showValue: boolean
  /** Relève : arrêter le bon d'un autre vendeur puis prendre la voiture à son nom. */
  takeover?: { vanId: string; owner: string | null }
}) {
  const router = useRouter()
  const [counted, setCounted] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((line) => [line.productId, Math.max(0, line.expected)])))
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, startTransition] = useTransition()

  const gaps = lines.map((line) => ({ line, gap: (counted[line.productId] ?? 0) - line.expected }))
  const missingUnits = gaps.filter((row) => row.gap < 0).reduce((sum, row) => sum - row.gap, 0)
  const extraUnits = gaps.filter((row) => row.gap > 0).reduce((sum, row) => sum + row.gap, 0)
  const missingValue = gaps.filter((row) => row.gap < 0).reduce((sum, row) => sum - row.gap * row.line.unitValue, 0)

  function submit() {
    setError(null)
    const form = new FormData()
    form.set("sortieId", sortieId)
    if (takeover) form.set("vanId", takeover.vanId)
    for (const line of lines) form.set(`count_${line.productId}`, String(counted[line.productId] ?? 0))
    startTransition(async () => {
      const result = takeover ? await takeOverVanAction(form) : await closeSortieAction(form)
      if ("error" in result) {
        setError(result.error)
        return
      }
      setDone(true)
      router.refresh()
    })
  }

  if (done) {
    return (
      <div className="flex items-center gap-3 rounded-3xl bg-emerald-50 p-5 text-emerald-800 ring-1 ring-emerald-100">
        <CheckCircle2 className="h-6 w-6" /> {takeover ? "Relève faite : la voiture est à votre nom, un bon de reprise est ouvert." : `Bon ${number} arrêté.`}
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div>
          {takeover ? (
            <>
              <p className="font-semibold text-slate-900">Relève de la voiture{number ? ` · bon ${number}` : ""}</p>
              <p className="text-xs text-slate-500">
                {takeover.owner
                  ? `Bon ouvert au nom de ${takeover.owner} (chargé le ${openedAt}). Comptez ensemble : les écarts restent à son nom, puis la voiture passe au vôtre.`
                  : "Aucun bon ouvert : le stock actuel de la voiture est repris dans un bon à votre nom."}
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-900">Bon {number}</p>
              <p className="text-xs text-slate-500">Chargé le {openedAt} · comptez ce qui reste dans la voiture</p>
            </>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            missingUnits ? "bg-rose-50 text-rose-700" : extraUnits ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {missingUnits ? `Manque ${missingUnits} unité(s)` : extraUnits ? `${extraUnits} en trop` : "Tout est juste"}
        </span>
      </div>

      <div className="hidden grid-cols-[minmax(0,1fr)_repeat(4,4.5rem)_9rem_4.5rem] gap-2 bg-slate-50 px-5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 md:grid">
        <span>Article</span>
        <span className="text-right">Chargé</span>
        <span className="text-right">Vendu</span>
        <span className="text-right">Gratuit</span>
        <span className="text-right">Attendu</span>
        <span className="text-center">Compté</span>
        <span className="text-right">Écart</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {gaps.map(({ line, gap }) => (
          <li key={line.productId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-5 py-3 md:grid-cols-[minmax(0,1fr)_repeat(4,4.5rem)_9rem_4.5rem] md:gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{line.name}</p>
              <p className="text-xs text-slate-500 md:hidden">
                chargé {fmt(line, line.loaded)} · vendu {fmt(line, line.sold)}
                {line.free ? ` · gratuit ${fmt(line, line.free)}` : ""}
                {line.back ? ` · rendu ${fmt(line, line.back)}` : ""} · attendu <span className="font-semibold text-slate-700">{fmt(line, line.expected)}</span>
              </p>
            </div>
            <span className="hidden text-right tabular-nums md:block">{fmt(line, line.loaded)}</span>
            <span className="hidden text-right tabular-nums md:block">{fmt(line, line.sold)}</span>
            <span className="hidden text-right tabular-nums text-slate-500 md:block">{fmt(line, line.free + line.back)}</span>
            <span className="hidden text-right font-semibold tabular-nums md:block">{fmt(line, line.expected)}</span>
            <div className="row-span-2 justify-self-end md:row-span-1 md:justify-self-center">
              <CartonStepper
                value={counted[line.productId] ?? 0}
                per={line.per}
                label={`Compté ${line.name}`}
                onChange={(pieces) => setCounted((current) => ({ ...current, [line.productId]: pieces }))}
              />
            </div>
            <span className={`text-xs font-bold tabular-nums md:text-right md:text-sm ${gap < 0 ? "text-rose-600" : gap > 0 ? "text-amber-700" : "text-emerald-600"}`}>
              {gap === 0 ? "✓" : gap > 0 ? `+${fmt(line, gap)}` : `−${fmt(line, -gap)}`}
            </span>
          </li>
        ))}
      </ul>

      <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
        {missingUnits && showValue ? (
          <p className="text-sm text-rose-700">
            Valeur manquante : <span className="font-semibold">{Math.round(missingValue / 1000).toLocaleString("fr-FR")} TND</span> au prix de revient, retenue sur le vendeur.
          </p>
        ) : null}
        {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p> : null}
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 text-base font-bold text-white hover:bg-violet-700 disabled:opacity-50 sm:w-auto sm:px-6"
        >
          <ClipboardCheck className="h-5 w-5" /> {pending ? (takeover ? "Relève en cours…" : "Arrêté en cours…") : takeover ? "Valider la relève et prendre la voiture" : "Valider l’arrêté"}
        </button>
      </div>
    </div>
  )
}
