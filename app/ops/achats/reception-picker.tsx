"use client"

import { useState } from "react"
import { formatTnd } from "@/lib/ops/money"

type Line = { id: string; name: string; qty: number; pack: string; unitMilli: number; vatBp: number }
type Reception = { id: string; number: string; date: string; ref: string | null; htMillimes: number; ttcMillimes: number; lines: Line[] }
type Group = { supplierId: string; supplier: string; receptions: Reception[] }

const cell = "block h-9 w-full rounded-lg border-0 bg-white px-2 text-right text-sm tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
const num = (value: string) => {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Bons de réception à facturer, groupés par fournisseur (une facture = un fournisseur : cocher une réception
 * d'un autre fournisseur remplace la sélection). Les lignes cochées s'affichent avec leur prix HT, modifiable
 * si la facture du fournisseur diffère du bon : l'écart corrige le prix de revient.
 */
export function ReceptionPicker({ groups }: { groups: Group[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [supplierId, setSupplierId] = useState<string | null>(null)
  const [prices, setPrices] = useState<Record<string, string>>({})
  const toggle = (group: Group, ids: string[], on: boolean) => {
    const next = new Set(group.supplierId === supplierId ? picked : [])
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    setPicked(next)
    setSupplierId(next.size ? group.supplierId : null)
    if (group.supplierId !== supplierId) setPrices({})
  }
  const chosen = groups.find((group) => group.supplierId === supplierId)
  const rows = chosen?.receptions.filter((row) => picked.has(row.id)) ?? []
  const lines = rows.flatMap((row) => row.lines.map((line) => ({ ...line, reception: row.number })))
  const priceOf = (line: Line) => (prices[line.id]?.trim() ? Math.round(num(prices[line.id]) * 1000) : line.unitMilli)
  const ht = lines.reduce((sum, line) => sum + line.qty * priceOf(line), 0)
  const vat = lines.reduce((sum, line) => sum + Math.round((line.qty * priceOf(line) * line.vatBp) / 10_000), 0)
  const gap = lines.reduce((sum, line) => sum + line.qty * (priceOf(line) - line.unitMilli), 0)

  return (
    <div className="space-y-3">
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="brId" value={id} />
      ))}
      {lines
        .filter((line) => prices[line.id]?.trim() && priceOf(line) !== line.unitMilli)
        .map((line) => (
          <input key={line.id} type="hidden" name={`price_${line.id}`} value={String(priceOf(line))} />
        ))}
      <div className="max-h-[35vh] space-y-2 overflow-y-auto pr-1">
        {groups.map((group) => {
          const ids = group.receptions.map((row) => row.id)
          const allOn = group.supplierId === supplierId && ids.every((id) => picked.has(id))
          return (
            <div key={group.supplierId} className={`rounded-xl p-2.5 ring-1 ${group.supplierId === supplierId ? "bg-violet-50/60 ring-violet-200" : "bg-slate-50 ring-slate-200"}`}>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <input type="checkbox" checked={allOn} onChange={(event) => toggle(group, ids, event.target.checked)} className="h-4 w-4 accent-violet-600" />
                {group.supplier}
                <span className="font-normal text-slate-400">· {group.receptions.length} réception(s)</span>
              </label>
              <ul className="mt-1.5 space-y-1 pl-6">
                {group.receptions.map((row) => (
                  <li key={row.id}>
                    <label className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={group.supplierId === supplierId && picked.has(row.id)}
                          onChange={(event) => toggle(group, [row.id], event.target.checked)}
                          className="h-4 w-4 accent-violet-600"
                        />
                        <span className="font-medium text-slate-800">{row.number}</span>
                        <span className="truncate text-xs text-slate-400">
                          {row.date}
                          {row.ref ? ` · BL ${row.ref}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-slate-600">{formatTnd(row.htMillimes)} HT</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      {lines.length ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Lignes de la facture · prix HT à corriger si la facture diffère</p>
          <div className="max-h-[35vh] space-y-1 overflow-y-auto pr-1">
            {lines.map((line) => {
              const changed = priceOf(line) !== line.unitMilli
              return (
                <div key={line.id} className={`grid grid-cols-[minmax(0,1fr)_64px_110px] items-center gap-2 rounded-lg px-2 py-1 text-sm ${changed ? "bg-amber-50 ring-1 ring-amber-200" : "bg-white ring-1 ring-slate-200/70"}`}>
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800">{line.name}</span>
                    <span className="block text-[11px] text-slate-400">
                      {line.reception} · TVA {line.vatBp / 100} %{changed ? ` · bon : ${(line.unitMilli / 1000).toFixed(3)}` : ""}
                    </span>
                  </span>
                  <span className="text-right text-xs tabular-nums text-slate-500">
                    {line.qty} {line.pack}
                  </span>
                  <input
                    inputMode="decimal"
                    value={prices[line.id] ?? ""}
                    placeholder={(line.unitMilli / 1000).toFixed(3)}
                    onChange={(event) => setPrices((current) => ({ ...current, [line.id]: event.target.value }))}
                    aria-label={`Prix HT facturé · ${line.name}`}
                    className={cell}
                  />
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        {rows.length
          ? `${rows.length} réception(s) de ${chosen?.supplier} → une facture : ${formatTnd(ht)} HT + ${formatTnd(vat)} TVA = ${formatTnd(ht + vat)} (hors timbre).${gap ? ` Écart avec les bons : ${gap > 0 ? "+" : "−"}${formatTnd(Math.abs(gap))} HT, reporté sur le prix de revient.` : ""}`
          : "Cochez les réceptions d’un même fournisseur que reprend sa facture."}
      </p>
    </div>
  )
}
