"use client"

import { useEffect, useRef, useState } from "react"
import { Minus, Plus } from "lucide-react"

/**
 * Compteur cartons (+ / −) avec un petit champ « pièces en plus ».
 * `value` et `onChange` sont en pièces ; un article sans carton compte simplement à l'unité.
 */
export function CartonStepper({ value, per = 1, onChange, label, tone = "slate" }: { value: number; per?: number; onChange: (pieces: number) => void; label: string; tone?: "slate" | "violet" | "rose" }) {
  const size = Math.max(1, per)
  const cartons = Math.floor(Math.max(0, value) / size)
  const loose = Math.max(0, value) % size
  const ring = tone === "rose" ? "ring-rose-300" : tone === "violet" ? "ring-violet-300" : "ring-slate-200"
  const digits = (text: string) => Number(text.replace(/\D/g, "")) || 0
  return (
    <div className="flex items-center gap-1.5">
      <div className={`flex items-center rounded-xl bg-white ring-1 ring-inset ${ring}`}>
        <button type="button" onClick={() => onChange(Math.max(0, value - size))} className="flex h-10 w-9 items-center justify-center text-slate-600" aria-label="Moins">
          <Minus className="h-4 w-4" />
        </button>
        <input
          value={cartons}
          onChange={(event) => onChange(digits(event.target.value) * size + loose)}
          inputMode="numeric"
          aria-label={size > 1 ? `Cartons ${label}` : label}
          className="h-10 w-12 border-0 bg-transparent text-center font-bold tabular-nums text-slate-900 outline-none"
        />
        <button type="button" onClick={() => onChange(value + size)} className="flex h-10 w-9 items-center justify-center text-slate-600" aria-label="Plus">
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {size > 1 ? (
        <label className="flex flex-col items-center text-[10px] leading-3 text-slate-400">
          <input
            value={loose || ""}
            onChange={(event) => onChange(cartons * size + Math.min(size - 1, digits(event.target.value)))}
            inputMode="numeric"
            placeholder="0"
            aria-label={`Pièces en plus ${label}`}
            className="h-8 w-10 rounded-lg border-0 bg-white text-center text-sm font-semibold tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none"
          />
          pc
        </label>
      ) : null}
    </div>
  )
}

const field =
  "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-base tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"

/**
 * Quantité en cartons + pièces. Envoie le total en pièces dans le champ `name`.
 * Le conditionnement suit l'article choisi dans le même formulaire (champ `productField`),
 * ou `per` s'il est fixé.
 */
export function PackQtyInput({
  name = "qty",
  packs = {},
  per: fixedPer,
  productField = "productId",
  required = true,
  defaultPieces,
}: {
  name?: string
  packs?: Record<string, number>
  per?: number
  productField?: string
  required?: boolean
  defaultPieces?: number
}) {
  const root = useRef<HTMLDivElement>(null)
  const [productId, setProductId] = useState("")
  const per = Math.max(1, fixedPer ?? packs[productId] ?? 1)
  const [cartons, setCartons] = useState(() => (defaultPieces != null ? String(Math.floor(defaultPieces / per)) : ""))
  const [units, setUnits] = useState(() => (defaultPieces != null && per > 1 ? String(defaultPieces % per) : ""))

  // L'article est souvent une liste avec recherche (champ caché) : on suit sa valeur.
  useEffect(() => {
    if (fixedPer) return
    const form = root.current?.closest("form")
    const input = form?.elements.namedItem(productField)
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return
    const read = () => setProductId(input.value)
    read()
    input.addEventListener("change", read)
    const observer = new MutationObserver(read)
    observer.observe(input, { attributes: true, attributeFilter: ["value"] })
    return () => {
      input.removeEventListener("change", read)
      observer.disconnect()
    }
  }, [fixedPer, productField])

  const total = Math.max(0, Math.round(Number(cartons || 0))) * per + (per > 1 ? Math.max(0, Math.round(Number(units || 0))) : 0)

  return (
    <div ref={root}>
      <input type="hidden" name={name} value={total > 0 ? String(total) : ""} />
      {per > 1 ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[11px] text-slate-400">Cartons de {per}</span>
            <input value={cartons} onChange={(event) => setCartons(event.target.value)} type="number" min={0} inputMode="numeric" className={field} />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-400">Pièces en plus</span>
            <input value={units} onChange={(event) => setUnits(event.target.value)} type="number" min={0} inputMode="numeric" className={field} />
          </label>
          <p className="col-span-2 text-[11px] text-slate-500">= {total.toLocaleString("fr-FR")} pièce(s)</p>
        </div>
      ) : (
        <input value={cartons} onChange={(event) => setCartons(event.target.value)} type="number" min={1} inputMode="numeric" required={required} className={field} />
      )}
      {per > 1 && required ? <input tabIndex={-1} aria-hidden className="sr-only" required value={total > 0 ? "ok" : ""} onChange={() => undefined} /> : null}
    </div>
  )
}
