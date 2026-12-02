"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"

type Row = { key: number; date: string; pct: string; method: string; reference: string }

const cell =
  "block w-full min-h-11 rounded-xl border-0 bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"

function addDays(base: Date, days: number) {
  const date = new Date(base.getTime() + days * 86_400_000)
  return date.toISOString().slice(0, 10)
}

const PRESETS: Array<{ label: string; plan: Array<[number, number]> }> = [
  { label: "Comptant", plan: [[0, 100]] },
  { label: "30 j", plan: [[30, 100]] },
  { label: "60 j", plan: [[60, 100]] },
  { label: "30 / 60", plan: [[30, 50], [60, 50]] },
  { label: "30 / 60 / 90", plan: [[30, 34], [60, 33], [90, 33]] },
]

/**
 * Échéancier d'une facture fournisseur : une ou plusieurs échéances en % du total,
 * avec le mode de paiement et le numéro de chèque / traite.
 * Vide = une seule échéance selon le délai du fournisseur.
 */
export function PurchaseSchedule({
  initial = [],
  defaultMethod = "TRANSFER",
  allowEmpty = true,
}: {
  initial?: Array<{ date: string; pct: number; method: string; reference: string | null }>
  defaultMethod?: string
  allowEmpty?: boolean
}) {
  const [rows, setRows] = useState<Row[]>(
    initial.map((row, index) => ({ key: index + 1, date: row.date, pct: String(row.pct), method: row.method, reference: row.reference || "" })),
  )
  const [next, setNext] = useState(initial.length + 1)
  const total = rows.reduce((sum, row) => sum + (Number(row.pct.replace(",", ".")) || 0), 0)

  function applyPreset(plan: Array<[number, number]>) {
    const today = new Date()
    setRows(plan.map(([days, pct], index) => ({ key: next + index, date: addDays(today, days), pct: String(pct), method: defaultMethod, reference: "" })))
    setNext(next + plan.length)
  }

  function update(key: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {allowEmpty ? (
          <button
            type="button"
            onClick={() => setRows([])}
            className={`inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold ring-1 ring-inset ${
              rows.length === 0 ? "bg-violet-600 text-white ring-violet-600" : "text-slate-700 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            Délai du fournisseur
          </button>
        ) : null}
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => applyPreset(preset.plan)}
            className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {rows.length ? (
        <div className="space-y-2">
          {rows.map((row, index) => (
            <div key={row.key} className="grid grid-cols-[1fr_72px_36px] gap-2 rounded-xl bg-slate-50 p-2 sm:grid-cols-[150px_72px_130px_1fr_36px]">
              <input type="date" name={`dueDate${index}`} value={row.date} onChange={(event) => update(row.key, { date: event.target.value })} className={cell} aria-label="Date d’échéance" />
              <label className="relative">
                <input name={`duePct${index}`} inputMode="decimal" value={row.pct} onChange={(event) => update(row.key, { pct: event.target.value })} className={`${cell} pr-6`} aria-label="Pourcentage" />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
              </label>
              <button
                type="button"
                onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                className="flex h-11 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last"
                aria-label="Retirer l’échéance"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <select name={`dueMethod${index}`} value={row.method} onChange={(event) => update(row.key, { method: event.target.value })} className={`${cell} col-span-1`} aria-label="Mode">
                <option value="TRANSFER">Virement</option>
                <option value="CHECK">Chèque</option>
                <option value="TRAITE">Traite</option>
                <option value="CASH">Espèces</option>
              </select>
              <input
                name={`dueRef${index}`}
                value={row.reference}
                onChange={(event) => update(row.key, { reference: event.target.value })}
                placeholder="N° chèque / traite"
                className={`${cell} col-span-2 sm:col-span-1`}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">Une seule échéance, calculée avec le délai de paiement du fournisseur.</p>
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={rows.length >= 12}
          onClick={() => {
            const last = rows[rows.length - 1]
            setRows((current) => [
              ...current,
              { key: next, date: last ? addDays(new Date(`${last.date}T12:00:00Z`), 30) : addDays(new Date(), 30), pct: String(Math.max(0, 100 - total)), method: last?.method || defaultMethod, reference: "" },
            ])
            setNext(next + 1)
          }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Ajouter une échéance
        </button>
        {rows.length ? (
          <p className={`text-sm font-semibold tabular-nums ${Math.abs(total - 100) < 0.01 ? "text-emerald-700" : "text-rose-600"}`}>
            Total {total.toLocaleString("fr-FR")} %
          </p>
        ) : null}
      </div>
    </div>
  )
}
