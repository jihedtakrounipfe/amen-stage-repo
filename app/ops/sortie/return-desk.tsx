"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Undo2 } from "lucide-react"
import { returnVanLinesAction } from "@/app/actions/ops-field"
import { formatUnits } from "@/lib/ops/packaging"
import { CartonStepper } from "../_components/pack-qty"

export type VanStockLine = { productId: string; name: string; onHand: number; per?: number }

/** Retour au dépôt : plusieurs articles d'un coup, avec « Tout rendre ». */
export function ReturnDesk({
  vanId,
  depots,
  defaultDepotId,
  stock,
}: {
  vanId: string
  depots: Array<{ id: string; name: string }>
  defaultDepotId: string
  stock: VanStockLine[]
}) {
  const router = useRouter()
  const [qty, setQty] = useState<Record<string, number>>({})
  const [depotId, setDepotId] = useState(defaultDepotId)
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0)

  const set = (line: VanStockLine, value: number) =>
    setQty((current) => {
      const next = { ...current }
      const clamped = Math.max(0, Math.min(line.onHand, Math.round(value)))
      if (clamped > 0) next[line.productId] = clamped
      else delete next[line.productId]
      return next
    })

  function submit() {
    setMessage(null)
    const lines = Object.entries(qty).map(([productId, value]) => ({ productId, qty: value }))
    if (!lines.length) return setMessage({ tone: "bad", text: "Indiquez ce qui revient au dépôt." })
    startTransition(async () => {
      const result = await returnVanLinesAction({ vanId, depotId, lines })
      if ("error" in result) {
        setMessage({ tone: "bad", text: result.error })
        return
      }
      setQty({})
      setMessage({ tone: "good", text: `${total} unité(s) rendue(s) au dépôt.` })
      router.refresh()
    })
  }

  if (!stock.length) {
    return <p className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-900/[0.06]">La voiture est vide.</p>
  }

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <p className="text-sm text-slate-600">Invendus ramenés le soir. Faites le retour avant l’arrêté.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setQty(Object.fromEntries(stock.filter((line) => line.onHand > 0).map((line) => [line.productId, line.onHand])))}
            className="inline-flex min-h-10 items-center rounded-xl bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
          >
            Tout rendre
          </button>
          {total ? (
            <button type="button" onClick={() => setQty({})} className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100">
              Effacer
            </button>
          ) : null}
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {stock.map((line) => {
          const value = qty[line.productId] ?? 0
          return (
            <li key={line.productId} className={`flex items-center gap-3 px-5 py-3 ${value ? "bg-violet-50/50" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{line.name}</p>
                <p className="text-xs text-slate-500">Dans la voiture : {formatUnits(line.onHand, { unitsPerCarton: line.per })}</p>
              </div>
              <CartonStepper value={value} per={line.per} label={`Rendre ${line.name}`} onChange={(pieces) => set(line, pieces)} />
              <button type="button" onClick={() => set(line, line.onHand)} className="hidden text-xs font-semibold text-violet-700 sm:block">
                Tout
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
        {depots.length > 1 ? (
          <select
            value={depotId}
            onChange={(event) => setDepotId(event.target.value)}
            className="min-h-11 rounded-xl border-0 bg-white px-3 text-sm ring-1 ring-inset ring-slate-200"
            aria-label="Dépôt de retour"
          >
            {depots.map((depot) => (
              <option key={depot.id} value={depot.id}>
                {depot.name}
              </option>
            ))}
          </select>
        ) : null}
        <button
          type="button"
          onClick={submit}
          disabled={pending || !total}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-violet-600 px-5 text-base font-bold text-white hover:bg-violet-700 disabled:opacity-50"
        >
          <Undo2 className="h-5 w-5" /> {pending ? "Retour…" : `Rendre ${total || ""} au dépôt`}
        </button>
        {message ? <p className={`text-sm font-medium ${message.tone === "good" ? "text-emerald-700" : "text-rose-700"}`}>{message.text}</p> : null}
      </div>
    </div>
  )
}
