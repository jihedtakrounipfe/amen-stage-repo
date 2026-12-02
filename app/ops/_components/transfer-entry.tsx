"use client"

import { useMemo, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { SearchSelect } from "./search-select"
import { CartonStepper } from "./pack-qty"
import { Field, FieldGrid, fieldClass } from "./form"

type Place = { id: string; name: string; responsible: boolean }
type Product = { id: string; name: string; sku: string; per: number }
type Stock = { productId: string; locationId: string; free: number }

const units = (pieces: number, per: number) => {
  if (per <= 1) return `${pieces} pc`
  const cartons = Math.floor(pieces / per)
  const loose = pieces % per
  return [cartons ? `${cartons} ct` : "", loose ? `${loose} pc` : ""].filter(Boolean).join(" + ") || "0"
}

/** Saisie d'un bon de transfert : départ, arrivée et articles (cartons + pièces), avec le disponible au départ. */
export function TransferEntry({ places, products, stocks }: { places: Place[]; products: Product[]; stocks: Stock[] }) {
  const sources = places.filter((place) => place.responsible)
  const [fromId, setFromId] = useState(sources[0]?.id ?? "")
  const [toId, setToId] = useState(places.find((place) => place.id !== (sources[0]?.id ?? ""))?.id ?? "")
  const [rows, setRows] = useState([{ key: 1, productId: "", qty: 0 }])
  const [next, setNext] = useState(2)
  const destination = places.find((place) => place.id === toId)

  const freeAt = useMemo(() => {
    const map = new Map<string, number>()
    for (const stock of stocks) if (stock.locationId === fromId) map.set(stock.productId, stock.free)
    return map
  }, [stocks, fromId])
  const options = products
    .filter((product) => (freeAt.get(product.id) ?? 0) > 0)
    .map((product) => ({ value: product.id, label: product.name, hint: `${product.sku} · ${units(freeAt.get(product.id) ?? 0, product.per)} dispo` }))

  if (!sources.length) {
    return <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">Aucun dépôt ou magasin ne vous est attribué comme responsable du stock : demandez-le dans Utilisateurs.</p>
  }

  return (
    <div className="space-y-4">
      <FieldGrid>
        <Field label="Départ (vous en êtes responsable)">
          <select
            name="fromId"
            value={fromId}
            onChange={(event) => {
              setFromId(event.target.value)
              setRows([{ key: next, productId: "", qty: 0 }])
              setNext((value) => value + 1)
              if (event.target.value === toId) setToId("")
            }}
            className={fieldClass}
          >
            {sources.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Arrivée">
          <select name="toId" value={toId} onChange={(event) => setToId(event.target.value)} required className={fieldClass}>
            <option value="">Choisir…</option>
            {places
              .filter((place) => place.id !== fromId)
              .map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
          </select>
        </Field>
      </FieldGrid>
      {destination ? (
        <p className={`rounded-xl px-3 py-2 text-xs ${destination.responsible ? "bg-emerald-50 text-emerald-800" : "bg-sky-50 text-sky-800"}`}>
          {destination.responsible
            ? "Vous êtes aussi responsable de l’arrivée : le transfert sera reçu dès l’enregistrement."
            : `La marchandise sera « en transit » jusqu’à ce qu’un responsable de ${destination.name} la compte et valide la réception.`}
        </p>
      ) : null}

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Articles</p>
        {rows.map((row, index) => {
          const product = products.find((item) => item.id === row.productId)
          const free = product ? freeAt.get(product.id) ?? 0 : 0
          const over = row.qty > free
          return (
            <div key={row.key} className={`space-y-2 rounded-xl p-2 ring-1 ring-inset ${over ? "bg-rose-50 ring-rose-200" : "bg-slate-50 ring-slate-200"}`}>
              <input type="hidden" name={`line_${index}_product`} value={row.productId} />
              <input type="hidden" name={`line_${index}_qty`} value={row.qty} />
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <SearchSelect
                    value={row.productId}
                    onChange={(value) => setRows((current) => current.map((item) => (item.key === row.key ? { ...item, productId: value, qty: item.qty || (products.find((p) => p.id === value)?.per ?? 1) } : item)))}
                    options={options}
                    placeholder="Article disponible au départ…"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setRows((current) => (current.length > 1 ? current.filter((item) => item.key !== row.key) : [{ ...current[0], productId: "", qty: 0 }]))}
                  className="flex h-10 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Retirer la ligne"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {product ? (
                <div className="flex flex-wrap items-center gap-3">
                  <CartonStepper value={row.qty} per={product.per} label={product.name} tone={over ? "rose" : "slate"} onChange={(qty) => setRows((current) => current.map((item) => (item.key === row.key ? { ...item, qty } : item)))} />
                  <span className={`text-xs ${over ? "font-semibold text-rose-700" : "text-slate-500"}`}>
                    {units(row.qty, product.per)} sur {units(free, product.per)} disponible(s){over ? " — trop" : ""}
                  </span>
                </div>
              ) : null}
            </div>
          )
        })}
        <button
          type="button"
          disabled={rows.length >= 80}
          onClick={() => {
            setRows((current) => [...current, { key: next, productId: "", qty: 0 }])
            setNext((value) => value + 1)
          }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Ajouter un article
        </button>
      </div>
      <Field label="Remarque">
        <input name="note" className={fieldClass} placeholder="Chauffeur, camion, motif…" />
      </Field>
    </div>
  )
}

/** Réception : quantité comptée par ligne (proposée = envoyée), remarque obligatoire en cas de manque. */
export function TransferReceive({ lines }: { lines: Array<{ id: string; name: string; per: number; qtySent: number }> }) {
  const [got, setGot] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((line) => [line.id, line.qtySent])))
  const short = lines.some((line) => (got[line.id] ?? 0) < line.qtySent)
  return (
    <div className="space-y-3">
      {lines.map((line) => {
        const value = got[line.id] ?? 0
        const missing = line.qtySent - value
        return (
          <div key={line.id} className={`space-y-1.5 rounded-xl p-2.5 ring-1 ring-inset ${missing > 0 ? "bg-amber-50 ring-amber-200" : "bg-slate-50 ring-slate-200"}`}>
            <input type="hidden" name={`got_${line.id}`} value={value} />
            <p className="text-sm font-semibold text-slate-900">{line.name}</p>
            <div className="flex flex-wrap items-center gap-3">
              <CartonStepper value={value} per={line.per} label={line.name} onChange={(qty) => setGot((current) => ({ ...current, [line.id]: Math.min(line.qtySent, qty) }))} />
              <span className="text-xs text-slate-500">
                Envoyé : {units(line.qtySent, line.per)}
                {missing > 0 ? <span className="font-semibold text-amber-800"> · manque {units(missing, line.per)}</span> : null}
              </span>
            </div>
          </div>
        )
      })}
      <Field label={short ? "Explication du manque (obligatoire)" : "Remarque"}>
        <input name="note" required={short} className={fieldClass} placeholder={short ? "Carton abîmé, erreur de chargement…" : ""} />
      </Field>
    </div>
  )
}
