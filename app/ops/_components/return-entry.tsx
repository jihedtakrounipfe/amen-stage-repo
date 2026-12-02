"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Check, Eye, Loader2, Plus, Printer, RotateCcw, Trash2 } from "lucide-react"
import { returnAction, returnSourceAction, returnSourcesAction } from "@/app/actions/ops-field"
import { formatTnd } from "@/lib/ops/money"
import { listPrice } from "@/lib/ops/pricing"
import { perCarton, priceIn, sellsByUnit } from "@/lib/ops/packaging"
import { RETURN_REASONS, returnPrice } from "@/lib/ops/returns"
import type { ReturnSource, ReturnSourceDoc } from "@/lib/ops/returns-data"
import { SearchSelect } from "./search-select"
import type { EntryCustomer, EntryLocation, EntryProduct } from "./sale-entry"

/** Une ligne d'avoir : `pack` = pièces par quantité (1 = pièce). `origin` = index de la ligne de la pièce d'origine. */
type Row = { key: number; productId: string; qty: string; pack: number; price: string; restock: boolean }

const COLUMNS = "lg:grid-cols-[minmax(240px,2.6fr)_80px_120px_110px_64px_110px_130px_36px]"
const cell = "block h-10 w-full rounded-lg border-0 bg-white px-2 text-sm tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 disabled:bg-slate-100 disabled:text-slate-500"
const field = "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"
const KIND_LABEL: Record<string, string> = { TICKET: "Ticket", DELIVERY: "BL", INVOICE: "Facture" }
const num = (value: string) => {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(parsed) ? parsed : 0
}
const d3 = (millimes: number) => (millimes / 1000).toFixed(3)

/**
 * Avoir complet, saisi au bureau : client, pièce d'origine (facture, BL ou ticket) dont on reprend les lignes au prix
 * de la vente et dans la limite de ce qui a été vendu, ou lignes libres ; état de chaque article (revendable = retour
 * en stock, abîmé = pas de retour), motif, imputation à l'encours ou remboursement espèces, puis impression.
 */
export function ReturnEntry({
  products,
  customers,
  locations,
  canEditPrice,
  printBase,
  initialSource,
}: {
  products: EntryProduct[]
  customers: EntryCustomer[]
  locations: EntryLocation[]
  canEditPrice: boolean
  printBase: string
  initialSource?: ReturnSource | null
}) {
  const [customerId, setCustomerId] = useState(initialSource?.customerId ?? "")
  const [docs, setDocs] = useState<ReturnSourceDoc[]>([])
  const [source, setSource] = useState<ReturnSource | null>(initialSource ?? null)
  const [loading, setLoading] = useState(false)
  const [locationId, setLocationId] = useState(
    (initialSource?.locationId && locations.some((item) => item.id === initialSource.locationId) ? initialSource.locationId : null) ??
      locations.find((item) => item.kind === "DEPOT")?.id ??
      locations[0]?.id ??
      "",
  )
  const [rows, setRows] = useState<Row[]>(() => (initialSource ? rowsFrom(initialSource) : [{ key: 1, productId: "", qty: "1", pack: 0, price: "", restock: true }]))
  const [next, setNext] = useState(1000)
  const [reason, setReason] = useState<string>(RETURN_REASONS[0])
  const [note, setNote] = useState("")
  const [refundChoice, setCashRefund] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ id: string; number: string } | null>(null)

  const customer = customers.find((row) => row.id === customerId)
  // Sans client (passant), l'avoir ne peut être que remboursé.
  const cashRefund = refundChoice || !customer
  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])
  const originOf = (productId: string) => source?.lines.find((line) => line.productId === productId)

  // Pièces du client choisi, pour y rattacher l'avoir.
  useEffect(() => {
    setDocs([])
    if (!customerId) return
    let live = true
    returnSourcesAction(customerId).then((result) => {
      if (live && result.ok) setDocs(result.docs)
    })
    return () => {
      live = false
    }
  }, [customerId])

  function rowsFrom(from: ReturnSource): Row[] {
    return from.lines.filter((line) => line.pieces > 0).map((line, index) => ({ key: index + 1, productId: line.productId, qty: "0", pack: line.packSize, price: "", restock: true }))
  }

  async function pickSource(id: string) {
    setError(null)
    if (!id) {
      setSource(null)
      setRows([{ key: next, productId: "", qty: "1", pack: 0, price: "", restock: true }])
      setNext((value) => value + 1)
      return
    }
    setLoading(true)
    const result = await returnSourceAction(id)
    setLoading(false)
    if (!result.ok) return setError("error" in result ? result.error : "Pièce introuvable")
    setSource(result.source)
    setRows(rowsFrom(result.source))
    if (result.source.locationId && locations.some((item) => item.id === result.source.locationId)) setLocationId(result.source.locationId)
  }

  /** Prix HT d'une ligne : celui de la vente d'origine, sinon le catalogue du client. */
  const basePrice = (row: Row) => {
    const origin = originOf(row.productId)
    if (origin) return returnPrice(origin, packOf(row))
    const product = productById.get(row.productId)
    if (!product) return 0
    return priceIn(listPrice(product, { customerCategory: customer?.category }), product, packOf(row) === 1 ? "UNIT" : "CARTON")
  }
  const packOf = (row: Row) => {
    if (row.pack) return row.pack
    const product = productById.get(row.productId)
    return product ? perCarton(product) : 1
  }
  const packChoices = (row: Row): number[] => {
    const origin = originOf(row.productId)
    if (origin) return origin.packSize > 1 ? (origin.unitSale || Object.keys(origin.priceByPack).includes("1") ? [origin.packSize, 1] : [origin.packSize]) : [1]
    const product = productById.get(row.productId)
    if (!product) return []
    return perCarton(product) > 1 ? (sellsByUnit(product) ? [perCarton(product), 1] : [perCarton(product)]) : [1]
  }

  const lines = rows.map((row) => {
    const product = productById.get(row.productId)
    const origin = originOf(row.productId)
    const qty = Math.max(0, Math.round(num(row.qty)))
    const pack = packOf(row)
    const base = basePrice(row)
    const unitHt = canEditPrice && row.price.trim() ? Math.round(num(row.price) * 1000) : base
    const ht = qty * unitHt
    const vatBp = product?.vatBp ?? origin?.vatBp ?? 0
    const vat = Math.round((ht * vatBp) / 10_000)
    return { row, product, origin, qty, pack, base, unitHt, ht, vatBp, vat, pieces: qty * pack, name: product?.name ?? origin?.name ?? "" }
  })
  const ht = lines.reduce((sum, item) => sum + item.ht, 0)
  const vat = lines.reduce((sum, item) => sum + item.vat, 0)
  const total = ht + vat
  const asked = new Map<string, number>()
  for (const item of lines) asked.set(item.row.productId, (asked.get(item.row.productId) ?? 0) + item.pieces)
  const tooMany = (productId: string) => {
    const origin = originOf(productId)
    return Boolean(origin && (asked.get(productId) ?? 0) > origin.pieces)
  }
  const update = (key: number, change: Partial<Row>) => setRows((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)))

  async function submit() {
    setError(null)
    const filled = lines.filter((item) => item.row.productId && item.qty > 0)
    if (!filled.length) return setError("Indiquez au moins un article et sa quantité")
    if (!customer && !cashRefund) return setError("Sans client, l’avoir est remboursé en espèces")
    const over = filled.find((item) => tooMany(item.row.productId))
    if (over) return setError(`${over.name} : ${over.origin?.pieces ?? 0} pièce(s) au plus à reprendre sur ${source?.number}`)
    if (source && filled.some((item) => item.unitHt > item.base)) return setError("Le prix d’un avoir ne peut pas dépasser celui de la vente d’origine")
    setBusy(true)
    try {
      const result = await returnAction({
        customerId: customer?.id ?? null,
        locationId,
        sourceDocumentId: source?.id ?? null,
        cashRefund,
        reason,
        note: note.trim() || null,
        lines: filled.map((item) => ({
          productId: item.row.productId,
          qty: item.qty,
          packSize: item.pack,
          restock: item.row.restock,
          ...(canEditPrice && item.row.price.trim() ? { unitHtMillimes: item.unitHt } : {}),
        })),
      })
      if (!result.ok) throw new Error("error" in result ? result.error : "Enregistrement refusé")
      setSaved({ id: result.id, number: result.number })
      window.open(`${printBase}/ventes/${result.id}/print?format=a4`, "_blank")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible")
    } finally {
      setBusy(false)
    }
  }

  if (saved) {
    return (
      <div className="space-y-4 rounded-2xl bg-emerald-50 p-6 text-center ring-1 ring-emerald-200">
        <p className="text-lg font-bold text-emerald-900">Avoir {saved.number} enregistré</p>
        <div className="flex flex-wrap justify-center gap-2">
          <a href={`${printBase}/ventes/${saved.id}/print?format=a4`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white">
            <Printer className="h-4 w-4" /> Imprimer (A4)
          </a>
          <a href={`${printBase}/ventes/${saved.id}/print?format=a4&vue=1`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
            <Eye className="h-4 w-4" /> Afficher
          </a>
          <button
            type="button"
            onClick={() => {
              setSaved(null)
              setSource(null)
              setRows([{ key: next, productId: "", qty: "1", pack: 0, price: "", restock: true }])
              setNext((value) => value + 1)
              setNote("")
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200"
          >
            <RotateCcw className="h-4 w-4" /> Nouvel avoir
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Client</span>
          <SearchSelect
            value={customerId}
            onChange={(value) => {
              setCustomerId(value)
              if (source && source.customerId !== value) void pickSource("")
            }}
            options={customers.map((row) => ({ value: row.id, label: row.name, hint: [row.place, row.taxId ? `MF ${row.taxId}` : null].filter(Boolean).join(" · ") }))}
            placeholder="Nom, matricule, téléphone…"
          />
          {customer ? <span className="mt-1 block text-xs text-slate-500">Doit {formatTnd(customer.openMillimes)}</span> : <span className="mt-1 block text-xs text-slate-400">Sans client : passant, remboursé en espèces.</span>}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Pièce d’origine</span>
          <select value={source?.id ?? ""} onChange={(event) => void pickSource(event.target.value)} disabled={loading || (!customerId && !source)} className={field}>
            <option value="">Sans pièce d’origine (lignes libres)</option>
            {source && !docs.some((doc) => doc.id === source.id) ? <option value={source.id}>{KIND_LABEL[source.kind] ?? source.kind} {source.number}</option> : null}
            {docs.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {KIND_LABEL[doc.kind] ?? doc.kind} {doc.number} · {doc.date} · {formatTnd(doc.totalMillimes)}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-slate-400">
            {loading ? "Chargement des lignes…" : source ? "Prix de la vente, quantités limitées à ce qui reste à reprendre." : "Recommandé : rattachez l’avoir à la facture ou au BL."}
          </span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Retour en stock vers</span>
          <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className={field}>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name} · {location.kind === "VAN" ? "voiture" : location.kind === "SHOP" ? "magasin" : "dépôt"}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className={`hidden flex-1 gap-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 lg:grid ${COLUMNS}`}>
            <span>Article</span>
            <span className="text-right">Qté</span>
            <span>Unité</span>
            <span className="text-right">PU HT</span>
            <span className="text-right">TVA</span>
            <span className="text-right">TTC</span>
            <span>État</span>
            <span />
          </div>
        </div>
        {source ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                setRows(
                  source.lines
                    .filter((line) => line.pieces > 0)
                    .map((line, index) => {
                      const whole = line.packSize > 1 && line.pieces % line.packSize === 0
                      return { key: next + index, productId: line.productId, qty: String(whole ? line.pieces / line.packSize : line.pieces), pack: whole ? line.packSize : 1, price: "", restock: true }
                    }),
                )
              }
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50"
            >
              Tout reprendre
            </button>
            <button type="button" onClick={() => setRows(rowsFrom(source))} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50">
              Remettre à zéro
            </button>
            {!source.lines.some((line) => line.pieces > 0) ? <span className="self-center text-xs font-semibold text-amber-700">Tout a déjà été repris sur cette pièce.</span> : null}
          </div>
        ) : null}
        {lines.map((item) => {
          const { row, origin } = item
          const label = (text: string) => <span className="mb-1 block text-[11px] font-medium text-slate-400 lg:hidden">{text}</span>
          const choices = packChoices(row)
          const bad = tooMany(row.productId)
          return (
            <div key={row.key} className={`grid grid-cols-2 items-start gap-2 rounded-xl p-2.5 ring-1 sm:grid-cols-4 lg:items-center lg:p-2 ${COLUMNS} ${bad ? "bg-rose-50 ring-rose-200" : item.qty > 0 ? "bg-violet-50/40 ring-violet-200" : "bg-slate-50 ring-slate-200/70 lg:bg-white"}`}>
              <div className="col-span-2 min-w-0 sm:col-span-4 lg:col-span-1">
                {label("Article")}
                {source ? (
                  <p className="flex h-10 items-center truncate text-sm font-medium text-slate-900">{item.name}</p>
                ) : (
                  <SearchSelect
                    value={row.productId}
                    onChange={(value) => update(row.key, { productId: value, pack: 0, price: "" })}
                    options={products.map((product) => ({ value: product.id, label: product.name, hint: product.sku }))}
                    placeholder="Choisir l’article…"
                  />
                )}
                {origin ? <p className={`text-[11px] ${bad ? "font-semibold text-rose-700" : "text-slate-400"}`}>Reste à reprendre : {origin.pieces} pièce(s) sur {origin.soldPieces} vendue(s)</p> : null}
              </div>
              <div>
                {label("Quantité")}
                <input inputMode="numeric" value={row.qty} onChange={(event) => update(row.key, { qty: event.target.value })} onFocus={(event) => event.target.select()} className={`${cell} text-right`} />
              </div>
              <div>
                {label("Unité")}
                {choices.length > 1 ? (
                  <span className="flex h-10 rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-inset ring-slate-200">
                    {choices.map((pack) => (
                      <button key={pack} type="button" onClick={() => update(row.key, { pack, price: "" })} className={`flex-1 rounded-md ${item.pack === pack ? "bg-violet-600 text-white" : "text-slate-500"}`}>
                        {pack > 1 ? `Ct ×${pack}` : "Pièce"}
                      </button>
                    ))}
                  </span>
                ) : (
                  <span className="flex h-10 items-center px-2 text-xs text-slate-400">{choices[0] > 1 ? `Carton ×${choices[0]}` : choices.length ? "Pièce" : "—"}</span>
                )}
              </div>
              <div>
                {label("PU HT")}
                <input
                  inputMode="decimal"
                  disabled={!canEditPrice}
                  value={row.price}
                  placeholder={row.productId ? d3(item.base) : "0.000"}
                  title={origin ? "Prix de la vente d’origine (on peut le baisser, jamais le dépasser)" : "Prix catalogue du client"}
                  onChange={(event) => update(row.key, { price: event.target.value })}
                  className={`${cell} text-right`}
                />
              </div>
              <div className="text-right">
                {label("TVA")}
                <p className="flex h-10 items-center justify-end text-sm text-slate-500">{row.productId ? `${item.vatBp / 100} %` : "—"}</p>
              </div>
              <div className="text-right">
                {label("TTC")}
                <p className="flex h-10 items-center justify-end text-sm font-semibold tabular-nums text-slate-900">{d3(item.ht + item.vat)}</p>
              </div>
              <div>
                {label("État")}
                <select value={row.restock ? "1" : "0"} onChange={(event) => update(row.key, { restock: event.target.value === "1" })} className={cell} title="Revendable : retour en stock. Abîmé ou périmé : pas de retour en stock.">
                  <option value="1">Revendable (stock)</option>
                  <option value="0">Abîmé / périmé</option>
                </select>
              </div>
              <div className="flex items-center justify-end lg:justify-center">
                <button
                  type="button"
                  onClick={() => setRows((current) => (current.length > 1 ? current.filter((other) => other.key !== row.key) : current))}
                  className="flex h-10 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Retirer la ligne"
                  title="Retirer la ligne"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          )
        })}
        {!source ? (
          <button
            type="button"
            disabled={rows.length >= 80}
            onClick={() => {
              setRows((current) => [...current, { key: next, productId: "", qty: "1", pack: 0, price: "", restock: true }])
              setNext((value) => value + 1)
            }}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Ajouter un article
          </button>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid gap-3 self-start sm:grid-cols-2">
          <label className="block text-[13px] font-medium text-slate-700">
            Motif
            <select value={reason} onChange={(event) => setReason(event.target.value)} className={`${field} mt-1.5`}>
              {RETURN_REASONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="block text-[13px] font-medium text-slate-700">
            Règlement
            <select value={cashRefund ? "1" : "0"} onChange={(event) => setCashRefund(event.target.value === "1")} className={`${field} mt-1.5`}>
              <option value="0" disabled={!customer}>
                Déduire de ce qu’il doit
              </option>
              <option value="1">Rembourser en espèces</option>
            </select>
          </label>
          <label className="block text-[13px] font-medium text-slate-700 sm:col-span-2">
            Note (imprimée sur l’avoir)
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} className={`${field} mt-1.5`} placeholder="N° de bon de retour, détail…" />
          </label>
        </div>

        <dl className="space-y-1.5 self-start rounded-2xl bg-slate-50 p-4 text-sm ring-1 ring-slate-200">
          <div className="flex justify-between">
            <dt className="text-slate-500">Total HT</dt>
            <dd className="tabular-nums">{formatTnd(ht)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">TVA</dt>
            <dd className="tabular-nums">{formatTnd(vat)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold">
            <dt>Avoir TTC</dt>
            <dd className="tabular-nums">{formatTnd(total)}</dd>
          </div>
          <p className="text-xs text-slate-500">
            {cashRefund ? "Remboursé en espèces au client." : customer ? `Déduit de ce que doit ${customer.name}${source ? `, d’abord sur ${source.number}` : ""}.` : ""}
            {lines.some((item) => item.qty > 0 && !item.row.restock) ? " Les articles abîmés ne reviennent pas en stock." : ""}
          </p>
          {error ? (
            <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 ring-2 ring-rose-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={submit}
            disabled={busy || loading}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-base font-bold text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" strokeWidth={3} />}
            Enregistrer l’avoir et imprimer
          </button>
        </dl>
      </div>
    </div>
  )
}
