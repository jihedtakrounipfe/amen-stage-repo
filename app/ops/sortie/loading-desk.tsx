"use client"

import { useMemo, useState, useTransition } from "react"
import { History, Minus, PackageCheck, Plus, RotateCcw, Search, Sparkles, Trash2, Truck } from "lucide-react"
import { loadVanAction } from "@/app/actions/ops-field"
import { formatUnits, valueOf } from "@/lib/ops/packaging"

export type LoadProduct = {
  id: string
  name: string
  sku: string
  barcode: string | null
  sellMillimes: number
  depot: number
  van: number
  /** Vendu depuis cette voiture ces 7 derniers jours. */
  sold7: number
  /** Quantité du dernier bon de cette voiture. */
  lastLoad: number
  imageUrl?: string | null
  /** Pièces par carton (toutes les quantités ci-dessus sont en pièces). */
  unitsPerCarton?: number
}

type Filter = "tous" | "vendus" | "dernier" | "vide"

function tnd(millimes: number) {
  return `${Math.round(millimes / 1000).toLocaleString("fr-FR")} TND`
}

/**
 * Chargement de la voiture : tous les articles, recherche, stock dépôt et voiture sur chaque ligne,
 * remplissage rapide (dernier bon, ventes des 7 jours), contrôle du stock dépôt avant validation.
 */
export function LoadingDesk({
  products,
  vanId,
  vanLabel,
  depots,
  defaultDepotId,
  printBase,
}: {
  products: LoadProduct[]
  vanId: string
  vanLabel: string
  depots: Array<{ id: string; name: string }>
  defaultDepotId: string
  printBase: string
}) {
  const [qty, setQty] = useState<Record<string, number>>({})
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("tous")
  const [depotId, setDepotId] = useState(defaultDepotId)
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const words = query
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  const shown = useMemo(
    () =>
      products.filter((product) => {
        const text = `${product.name} ${product.sku} ${product.barcode ?? ""}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
        if (!words.every((word) => text.includes(word))) return false
        if (filter === "vendus") return product.sold7 > 0
        if (filter === "dernier") return product.lastLoad > 0
        if (filter === "vide") return product.van <= 0 && product.depot > 0
        return true
      }),
    [products, words, filter],
  )

  const lines = products.filter((product) => (qty[product.id] ?? 0) > 0)
  const units = lines.reduce((sum, product) => sum + qty[product.id], 0)
  const value = lines.reduce((sum, product) => sum + valueOf(qty[product.id], product.sellMillimes, product), 0)
  const overflow = lines.filter((product) => qty[product.id] > product.depot)
  const lastCount = products.filter((product) => product.lastLoad > 0).length
  const soldCount = products.filter((product) => product.sold7 > 0).length

  const set = (id: string, value: number) =>
    setQty((current) => {
      const next = { ...current }
      if (value > 0) next[id] = Math.round(value)
      else delete next[id]
      return next
    })

  function fill(kind: "dernier" | "vendus") {
    const next: Record<string, number> = {}
    for (const product of products) {
      const wanted = kind === "dernier" ? product.lastLoad : Math.max(0, product.sold7 - product.van)
      const capped = Math.min(wanted, Math.max(0, product.depot))
      if (capped > 0) next[product.id] = capped
    }
    setQty(next)
    setError(null)
  }

  function submit() {
    setError(null)
    if (!lines.length) return setError("Ajoutez au moins un article.")
    if (overflow.length) return setError(`Pas assez au dépôt pour : ${overflow.map((product) => product.name).join(", ")}.`)
    startTransition(async () => {
      const result = await loadVanAction({ vanId, depotId, note, lines: lines.map((product) => ({ productId: product.id, qty: qty[product.id] })) })
      if ("error" in result) {
        setError(result.error)
        return
      }
      window.location.assign(`${printBase}/${result.id}/print`)
    })
  }

  const chip = (value: Filter, label: string, count?: number) => (
    <button
      key={value}
      type="button"
      onClick={() => setFilter(value)}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition ${
        filter === value ? "bg-violet-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
      }`}
    >
      {label}
      {count !== undefined ? <span className={`text-xs ${filter === value ? "text-white/75" : "text-slate-400"}`}>{count}</span> : null}
    </button>
  )

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="min-w-0 space-y-3">
        {/* Remplissage rapide */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fill("dernier")}
            disabled={!lastCount}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3.5 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-200 hover:ring-violet-300 disabled:opacity-40"
          >
            <History className="h-4 w-4 text-violet-600" /> Reprendre le dernier bon
          </button>
          <button
            type="button"
            onClick={() => fill("vendus")}
            disabled={!soldCount}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3.5 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-200 hover:ring-violet-300 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4 text-violet-600" /> Recharger ce qui s’est vendu (7 j)
          </button>
          {lines.length ? (
            <button type="button" onClick={() => setQty({})} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100">
              <Trash2 className="h-4 w-4" /> Vider
            </button>
          ) : null}
        </div>

        <label className="relative block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Chercher un article, une référence, un code-barres…"
            className="block min-h-12 w-full rounded-2xl border-0 bg-white pl-11 pr-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500"
          />
        </label>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {chip("tous", "Tous", products.length)}
          {chip("vendus", "Vendus cette semaine", soldCount)}
          {chip("dernier", "Dans le dernier bon", lastCount)}
          {chip("vide", "Absents de la voiture", products.filter((product) => product.van <= 0 && product.depot > 0).length)}
        </div>

        <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
          {shown.map((product) => {
            const value = qty[product.id] ?? 0
            const over = value > product.depot
            const per = Math.max(1, product.unitsPerCarton ?? 1)
            const fmt = (pieces: number) => formatUnits(pieces, product)
            const cartons = Math.floor(value / per)
            const loose = value % per
            return (
              <li key={product.id} className={`flex items-center gap-3 px-4 py-3 ${value > 0 ? "bg-violet-50/50" : ""}`}>
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.imageUrl} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">{product.name}</p>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                    {per > 1 ? <span>Carton de {per}</span> : null}
                    <span className={product.depot <= 0 ? "font-semibold text-rose-600" : ""}>Dépôt {fmt(product.depot)}</span>
                    <span>Voiture {fmt(product.van)}</span>
                    {product.sold7 > 0 ? <span className="text-violet-700">Vendu 7 j : {fmt(product.sold7)}</span> : null}
                    {product.lastLoad > 0 ? <span>Dernier bon : {fmt(product.lastLoad)}</span> : null}
                  </p>
                  {over ? <p className="mt-0.5 text-xs font-semibold text-rose-600">Plus que le stock du dépôt</p> : null}
                </div>
                <div className="flex items-center gap-1.5">
                  {value === 0 ? (
                    <button
                      type="button"
                      disabled={product.depot <= 0}
                      onClick={() => set(product.id, Math.min(product.depot, Math.max(1, product.lastLoad || per)))}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-700 disabled:bg-slate-200 disabled:text-slate-400"
                    >
                      <Plus className="h-4 w-4" /> Charger
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                    <div className={`flex items-center rounded-xl bg-white ring-1 ring-inset ${over ? "ring-rose-300" : "ring-violet-300"}`}>
                      <button type="button" onClick={() => set(product.id, value - per)} className="flex h-11 w-10 items-center justify-center text-slate-600" aria-label="Moins">
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        value={cartons}
                        onChange={(event) => set(product.id, (Number(event.target.value.replace(/\D/g, "")) || 0) * per + loose)}
                        inputMode="numeric"
                        aria-label={per > 1 ? `Cartons ${product.name}` : `Quantité ${product.name}`}
                        className="h-11 w-12 border-0 bg-transparent text-center text-base font-bold tabular-nums text-slate-900 outline-none"
                      />
                      <button type="button" onClick={() => set(product.id, value + per)} className="flex h-11 w-10 items-center justify-center text-slate-600" aria-label="Plus">
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {per > 1 ? (
                      <label className="flex flex-col items-center text-[10px] text-slate-400">
                        <input
                          value={loose || ""}
                          onChange={(event) => set(product.id, cartons * per + Math.min(per - 1, Number(event.target.value.replace(/\D/g, "")) || 0))}
                          inputMode="numeric"
                          placeholder="0"
                          aria-label={`Pièces en plus ${product.name}`}
                          className="h-8 w-10 rounded-lg border-0 bg-white text-center text-sm font-semibold tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none"
                        />
                        pc
                      </label>
                    ) : null}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
          {!shown.length ? <li className="px-4 py-10 text-center text-sm text-slate-500">Aucun article ne correspond.</li> : null}
        </ul>
      </section>

      {/* Récapitulatif du bon */}
      <aside id="ops-load-summary" className="min-w-0 scroll-mt-20 lg:sticky lg:top-24 lg:self-start">
        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/[0.06]">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-600 text-white">
              <Truck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Bon de sortie vers</p>
              <p className="truncate font-semibold text-slate-900">{vanLabel}</p>
            </div>
          </div>
          {depots.length > 1 ? (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Depuis le dépôt</span>
              <select
                value={depotId}
                onChange={(event) => setDepotId(event.target.value)}
                className="block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-[15px] ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
              >
                {depots.map((depot) => (
                  <option key={depot.id} value={depot.id}>
                    {depot.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {lines.length ? (
            <ul className="max-h-[40vh] space-y-1.5 overflow-y-auto pr-1 text-sm">
              {lines.map((product) => (
                <li key={product.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                  <span className="truncate text-slate-700">{product.name}</span>
                  <span className={`shrink-0 font-bold tabular-nums ${qty[product.id] > product.depot ? "text-rose-600" : "text-slate-900"}`}>× {formatUnits(qty[product.id], product)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              Touchez « Charger » sur les articles, ou utilisez « Reprendre le dernier bon ».
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 py-2">
              <p className="text-lg font-bold tabular-nums text-slate-900">{lines.length}</p>
              <p className="text-[11px] text-slate-500">articles</p>
            </div>
            <div className="rounded-xl bg-slate-50 py-2">
              <p className="text-lg font-bold tabular-nums text-slate-900">{units}</p>
              <p className="text-[11px] text-slate-500">unités</p>
            </div>
            <div className="rounded-xl bg-slate-50 py-2">
              <p className="text-lg font-bold tabular-nums text-slate-900">{tnd(value).replace(" TND", "")}</p>
              <p className="text-[11px] text-slate-500">TND (vente)</p>
            </div>
          </div>

          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Note (tournée, remarque…)"
            className="block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-[15px] ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
          />
          {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p> : null}
          <button
            type="button"
            onClick={submit}
            disabled={pending || !lines.length}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 text-base font-bold text-white shadow-sm hover:bg-violet-700 disabled:opacity-50"
          >
            <PackageCheck className="h-5 w-5" />
            {pending ? "Transfert en cours…" : "Valider et imprimer le bon"}
          </button>
          <p className="flex items-start gap-1.5 text-xs text-slate-500">
            <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Le stock passe du dépôt à la voiture. Le soir, l’arrêté compare ce qui reste à ce qui a été vendu.
          </p>
        </div>
      </aside>

      {/* Barre mobile */}
      {lines.length ? (
        <div className="fixed inset-x-3 bottom-24 z-30 lg:hidden">
          <a
            href="#ops-load-summary"
            className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 text-white shadow-xl"
          >
            <span className="text-sm">
              <span className="font-bold">{lines.length}</span> article(s) · <span className="font-bold">{units}</span> unités
            </span>
            <span className="rounded-xl bg-violet-500 px-3 py-1.5 text-sm font-semibold">Voir le bon</span>
          </a>
        </div>
      ) : null}
    </div>
  )
}
