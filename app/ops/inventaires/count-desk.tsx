"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, ClipboardCheck, MessageSquare, Plus, ScanLine, Search } from "lucide-react"
import { saveInventoryCountsAction } from "@/app/actions/ops-inventory"
import { formatUnits } from "@/lib/ops/packaging"
import { CartonStepper } from "../_components/pack-qty"
import { BarcodeScanner, scannerSupported } from "../_components/barcode-scanner"

export type CountLine = {
  productId: string
  name: string
  sku: string
  codes: string[]
  per: number
  counted: number | null
  /** Attendu : absent quand l'inventaire est à l'aveugle. */
  expected: number | null
  note: string | null
  by: string | null
  added: boolean
}

export type CountProduct = { id: string; name: string; sku: string; codes: string[]; per: number }

type Draft = Record<string, { qty?: number; note?: string }>

const clean = (text: string) => text.trim().toLowerCase()

/**
 * Saisie du comptage sur téléphone : scanner ou chercher l'article, taper cartons + pièces.
 * Le brouillon est gardé sur le téléphone tant qu'il n'est pas enregistré (coupure de réseau, page fermée).
 */
export function CountDesk({ inventoryId, number, blind, lines, products }: { inventoryId: string; number: string; blind: boolean; lines: CountLine[]; products: CountProduct[] }) {
  const router = useRouter()
  const storageKey = `ops-inventory-${inventoryId}`
  const [draft, setDraft] = useState<Draft>({})
  const [extra, setExtra] = useState<CountProduct[]>([])
  const [query, setQuery] = useState("")
  const [scanning, setScanning] = useState(false)
  const [notesOpen, setNotesOpen] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [canScan, setCanScan] = useState(false)
  useEffect(() => setCanScan(scannerSupported()), [])

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) || "null") as { draft?: Draft; extra?: CountProduct[] } | null
      if (saved?.draft) setDraft(saved.draft)
      if (saved?.extra) setExtra(saved.extra)
    } catch {
      // brouillon illisible : on repart de l'enregistré
    }
  }, [storageKey])

  useEffect(() => {
    try {
      if (Object.keys(draft).length || extra.length) window.localStorage.setItem(storageKey, JSON.stringify({ draft, extra }))
      else window.localStorage.removeItem(storageKey)
    } catch {
      // stockage indisponible : pas de brouillon
    }
  }, [draft, extra, storageKey])

  const rows: CountLine[] = useMemo(
    () => [
      ...lines,
      ...extra
        .filter((product) => !lines.some((line) => line.productId === product.id))
        .map((product) => ({ productId: product.id, name: product.name, sku: product.sku, codes: product.codes, per: product.per, counted: null, expected: null, note: null, by: null, added: true })),
    ],
    [lines, extra],
  )

  const valueOf = (row: CountLine) => draft[row.productId]?.qty ?? row.counted
  const done = rows.filter((row) => valueOf(row) != null).length
  const dirty = Object.keys(draft).length > 0

  const found = useMemo(() => {
    const text = clean(query)
    if (text.length < 2) return { inList: [] as CountLine[], outside: [] as CountProduct[] }
    const match = (name: string, sku: string, codes: string[]) => clean(name).includes(text) || clean(sku).includes(text) || codes.some((code) => code === query.trim())
    const inList = rows.filter((row) => match(row.name, row.sku, row.codes)).slice(0, 6)
    const outside = products.filter((product) => !rows.some((row) => row.productId === product.id) && match(product.name, product.sku, product.codes)).slice(0, 6)
    return { inList, outside }
  }, [query, rows, products])

  function focus(productId: string) {
    setQuery("")
    setHighlight(productId)
    window.setTimeout(() => document.getElementById(`line-${productId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50)
  }

  function onCode(code: string) {
    setScanning(false)
    const row = rows.find((item) => item.codes.includes(code))
    if (row) return focus(row.productId)
    const product = products.find((item) => item.codes.includes(code))
    if (product) {
      setExtra((current) => [...current, product])
      return focus(product.id)
    }
    setMessage({ tone: "error", text: `Code ${code} inconnu.` })
  }

  function setQty(productId: string, qty: number) {
    setDraft((current) => ({ ...current, [productId]: { ...current[productId], qty } }))
  }

  function setNote(productId: string, note: string) {
    setDraft((current) => ({ ...current, [productId]: { ...current[productId], note } }))
  }

  function send(finish: boolean) {
    setMessage(null)
    const counts = rows
      .filter((row) => draft[row.productId] || (finish && row.counted != null))
      .map((row) => ({ productId: row.productId, qty: valueOf(row) ?? -1, note: draft[row.productId]?.note ?? row.note }))
      .filter((row) => row.qty >= 0)
    startTransition(async () => {
      const result = await saveInventoryCountsAction({ id: inventoryId, counts, finish })
      if ("error" in result) {
        setMessage({ tone: "error", text: result.error })
        return
      }
      setDraft({})
      setExtra([])
      setMessage({ tone: "ok", text: finish ? ("exact" in result && result.exact ? "Comptage terminé : tout est juste." : "Comptage terminé : les écarts sont envoyés à la direction.") : "Comptage enregistré." })
      router.refresh()
    })
  }

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
      <div className="space-y-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-semibold text-slate-900">Comptage {number}</p>
            <p className="text-xs text-slate-500">
              {blind ? "À l’aveugle : comptez ce que vous voyez, l’écart s’affiche à la fin." : "Comptez ce que vous voyez."} Tapez 0 si l’article est absent.
            </p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
            {done}/{rows.length} compté(s)
          </span>
        </div>
        <div className="flex gap-2">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Chercher ou taper un code-barres…"
              className="block min-h-12 w-full rounded-2xl border-0 bg-slate-50 pl-9 pr-3 text-base ring-1 ring-inset ring-slate-200 outline-none focus:bg-white focus:ring-2 focus:ring-violet-500"
            />
          </label>
          {canScan ? (
            <button type="button" onClick={() => setScanning(true)} className="flex min-h-12 items-center gap-2 rounded-2xl bg-violet-600 px-4 text-sm font-bold text-white">
              <ScanLine className="h-5 w-5" /> Scanner
            </button>
          ) : null}
        </div>
        {found.inList.length || found.outside.length ? (
          <ul className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
            {found.inList.map((row) => (
              <li key={row.productId}>
                <button type="button" onClick={() => focus(row.productId)} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50">
                  <span className="truncate font-medium text-slate-900">{row.name}</span>
                  <span className="shrink-0 text-xs text-slate-400">dans la liste</span>
                </button>
              </li>
            ))}
            {found.outside.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => {
                    setExtra((current) => [...current, product])
                    focus(product.id)
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-amber-50"
                >
                  <span className="truncate font-medium text-slate-900">{product.name}</span>
                  <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-700">
                    <Plus className="h-3.5 w-3.5" /> trouvé en plus
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {scanning ? <BarcodeScanner onResult={onCode} onClose={() => setScanning(false)} /> : null}

      <ul className="divide-y divide-slate-100">
        {rows.map((row) => {
          const qty = valueOf(row)
          const note = draft[row.productId]?.note ?? row.note ?? ""
          const fmt = (pieces: number) => formatUnits(pieces, { unitsPerCarton: row.per })
          return (
            <li key={row.productId} id={`line-${row.productId}`} className={`scroll-mt-28 px-4 py-3 sm:px-5 ${highlight === row.productId ? "bg-violet-50/70" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">
                    {row.name}
                    {row.added ? <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">en plus</span> : null}
                  </p>
                  <p className="text-xs text-slate-500">
                    {row.sku}
                    {row.per > 1 ? ` · ${row.per} pièces/carton` : ""}
                    {row.expected != null ? ` · attendu ${fmt(row.expected)}` : ""}
                    {qty == null ? <span className="font-semibold text-violet-700"> · à compter</span> : draft[row.productId]?.qty != null ? <span className="font-semibold text-amber-700"> · pas encore enregistré</span> : row.by ? ` · compté par ${row.by}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <CartonStepper value={qty ?? 0} per={row.per} label={`Compté ${row.name}`} tone={qty == null ? "violet" : "slate"} onChange={(pieces) => setQty(row.productId, pieces)} />
                  {qty == null ? (
                    <button type="button" onClick={() => setQty(row.productId, 0)} className="min-h-10 rounded-xl px-2 text-xs font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
                      Absent
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Note"
                    onClick={() => setNotesOpen((current) => ({ ...current, [row.productId]: !current[row.productId] }))}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${note ? "bg-amber-50 text-amber-700 ring-amber-200" : "text-slate-400 ring-slate-200"}`}
                  >
                    <MessageSquare className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {notesOpen[row.productId] ? (
                <input
                  value={note}
                  onChange={(event) => setNote(row.productId, event.target.value)}
                  maxLength={300}
                  placeholder="Abîmé, périmé, mal rangé…"
                  className="mt-2 block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-sm ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
                />
              ) : null}
            </li>
          )
        })}
      </ul>

      <div className="sticky bottom-0 space-y-3 border-t border-slate-100 bg-white/95 px-4 py-4 backdrop-blur sm:px-5">
        {message ? (
          <p className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${message.tone === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
            {message.tone === "ok" ? <CheckCircle2 className="h-4 w-4" /> : null}
            {message.text}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={pending || !dirty}
            onClick={() => send(false)}
            className="min-h-12 rounded-2xl px-5 text-base font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 disabled:opacity-40"
          >
            Enregistrer (continuer plus tard)
          </button>
          <button
            type="button"
            disabled={pending || done < rows.length}
            onClick={() => send(true)}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-5 text-base font-bold text-white hover:bg-violet-700 disabled:opacity-40 sm:flex-none"
          >
            <ClipboardCheck className="h-5 w-5" /> {pending ? "Envoi…" : done < rows.length ? `Encore ${rows.length - done} à compter` : "Terminer le comptage"}
          </button>
        </div>
      </div>
    </div>
  )
}
