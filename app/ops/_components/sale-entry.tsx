"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, Check, Eye, Loader2, Plus, Printer, RotateCcw, Trash2 } from "lucide-react"
import { sellAction } from "@/app/actions/ops"
import { formatTnd } from "@/lib/ops/money"
import { listPrice } from "@/lib/ops/pricing"
import { perCarton, priceIn, sellsByUnit, type SaleUnit } from "@/lib/ops/packaging"
import { saleActivity } from "@/lib/ops/activities"
import { formatRateBp, saleWithholding, type WithholdingRule } from "@/lib/ops/withholding"
import { SearchSelect } from "./search-select"

export type EntryProduct = {
  id: string
  name: string
  sku: string
  activity: string
  vatBp: number
  sellMillimes: number
  semiMillimes: number | null
  shopMillimes: number | null
  unitsPerCarton: number
  unitPremiumBp: number
  unitSale: boolean
}
export type EntryCustomer = {
  id: string
  name: string
  category: string
  taxId: string | null
  place: string | null
  creditLimitMillimes: number
  paymentDays: number
  withholdingApplies: boolean
  openMillimes: number
}
export type EntryLocation = { id: string; name: string; kind: string }
export type EntryStock = { productId: string; locationId: string; free: number }

type Row = { key: number; productId: string; qty: string; unit: SaleUnit; price: string; discount: string }
type Kind = "DELIVERY" | "INVOICE"
type Method = "CREDIT" | "CASH" | "CHECK" | "TRAITE" | "TRANSFER"
type PayMethod = Exclude<Method, "CREDIT">
/** Un règlement reçu ; montant vide = « le reste » (un seul règlement peut l'être). */
type Pay = { key: number; method: PayMethod; amount: string; due: string; reference: string }

const COLUMNS = "lg:grid-cols-[minmax(240px,2.6fr)_76px_118px_110px_70px_64px_110px_110px_36px]"
const cell = "block h-10 w-full rounded-lg border-0 bg-white px-2 text-sm tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 disabled:bg-slate-100 disabled:text-slate-500"
const field = "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"
const num = (value: string) => {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(parsed) ? parsed : 0
}
const d3 = (millimes: number) => (millimes / 1000).toFixed(3)
const METHODS: Array<{ value: PayMethod; label: string }> = [
  { value: "CASH", label: "Espèces" },
  { value: "CHECK", label: "Chèque" },
  { value: "TRAITE", label: "Traite" },
  { value: "TRANSFER", label: "Virement" },
]

/**
 * Saisie de bureau d'un BL ou d'une facture, en tableau (direction, finance, commercial sédentaire) :
 * client avec encours et plafond, stock de sortie, lignes avec prix du client, remise, TVA, TTC, règlement et échéance.
 * Mêmes règles que la vente terrain (stock, plafond, prix, droits) ; l'impression A4 suit l'enregistrement.
 */
export function SaleEntry({
  products,
  customers,
  locations,
  stocks,
  kinds,
  methods,
  canEditPrice,
  printBase,
  timbreMillimes = 1000,
  withholdingRule = null,
}: {
  products: EntryProduct[]
  customers: EntryCustomer[]
  locations: EntryLocation[]
  stocks: EntryStock[]
  kinds: Kind[]
  methods: Method[]
  canEditPrice: boolean
  printBase: string
  timbreMillimes?: number
  /** Barème « Retenue subie sur nos ventes » (taux, seuil, base). */
  withholdingRule?: Pick<WithholdingRule, "rateBp" | "thresholdMillimes" | "base" | "active"> | null
}) {
  const [kind, setKind] = useState<Kind>(kinds[0] ?? "DELIVERY")
  const [customerId, setCustomerId] = useState("")
  const [locationId, setLocationId] = useState(locations.find((item) => item.kind === "DEPOT")?.id ?? locations[0]?.id ?? "")
  const [rows, setRows] = useState<Row[]>([{ key: 1, productId: "", qty: "1", unit: "CARTON", price: "", discount: "" }])
  const [next, setNext] = useState(2)
  const canCredit = methods.includes("CREDIT")
  const payMethods = METHODS.filter((item) => methods.includes(item.value))
  // Avec le droit crédit, rien n'est encaissé par défaut (tout à crédit) ; sinon un règlement espèces du total.
  const [pays, setPays] = useState<Pay[]>(canCredit ? [] : [{ key: 1, method: "CASH", amount: "", due: "", reference: "" }])
  const [creditDue, setCreditDue] = useState("")
  // Retenue à la source : cochée par défaut dès que la facture atteint le seuil du barème.
  const [rasOff, setRasOff] = useState(false)
  const [certificate, setCertificate] = useState("")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ id: string; number: string; kind: Kind } | null>(null)

  const customer = customers.find((row) => row.id === customerId)
  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products])
  const freeAt = (productId: string) => stocks.find((row) => row.productId === productId && row.locationId === locationId)?.free ?? 0
  /** Prix catalogue HT du client (gros, ou semi-gros pour un demi-grossiste), au carton ou à la pièce. */
  const catalog = (product: EntryProduct, unit: SaleUnit) => priceIn(listPrice(product, { channel: "BUREAU", customerCategory: customer?.category }), product, unit)

  const line = (row: Row) => {
    const product = productById.get(row.productId)
    if (!product) return { product: undefined, gross: 0, net: 0, ht: 0, vat: 0, ttc: 0, pieces: 0, catalogPrice: 0 }
    const catalogPrice = catalog(product, row.unit)
    const gross = row.price.trim() ? Math.round(num(row.price) * 1000) : catalogPrice
    const net = Math.round(gross * (1 - Math.min(100, Math.max(0, num(row.discount))) / 100))
    const qty = Math.max(0, Math.round(num(row.qty)))
    const ht = qty * net
    const vat = Math.round((ht * product.vatBp) / 10_000)
    return { product, gross, net, ht, vat, ttc: ht + vat, pieces: qty * (row.unit === "UNIT" ? 1 : perCarton(product)), catalogPrice }
  }
  const lines = rows.map((row) => ({ row, ...line(row) }))
  const ht = lines.reduce((sum, item) => sum + item.ht, 0)
  const vat = lines.reduce((sum, item) => sum + item.vat, 0)
  const discount = lines.reduce((sum, item) => sum + Math.max(0, item.gross - item.net) * Math.max(0, Math.round(num(item.row.qty))), 0)
  const typed = pays.reduce((sum, pay) => sum + (pay.amount.trim() ? Math.round(num(pay.amount) * 1000) : 0), 0)
  const blank = pays.find((pay) => !pay.amount.trim())
  // Comme au serveur : pas de timbre quand tout est réglé par virement.
  const bankOnly = pays.length > 0 && pays.every((pay) => pay.method === "TRANSFER") && (Boolean(blank) || typed >= ht + vat)
  const stamp = kind === "INVOICE" && !bankOnly ? timbreMillimes : 0
  const total = ht + vat + stamp
  const rasRule = withholdingRule && withholdingRule.active && withholdingRule.rateBp > 0 ? withholdingRule : null
  // Facture : affichée dès que le montant atteint le seuil, même avant de choisir le client, pour ne pas l'oublier.
  const rasShown = kind === "INVOICE" && Boolean(rasRule) && ht > 0
  const rasDue = rasRule ? saleWithholding(rasRule, { withholdingBp: rasRule.rateBp, totalMillimes: total, htMillimes: ht }) : 0
  const ras = rasOff || kind !== "INVOICE" ? 0 : rasDue
  // Le client retient la retenue et paie le net.
  const net = total - ras
  const blankAmount = blank ? Math.max(0, net - typed) : 0
  const paid = typed + blankAmount
  const rest = Math.max(0, net - paid)
  const over = typed > net + 5
  const overLimit = customer && customer.creditLimitMillimes > 0 && rest > 0 && customer.openMillimes + rest > customer.creditLimitMillimes
  const updatePay = (key: number, change: Partial<Pay>) => setPays((current) => current.map((pay) => (pay.key === key ? { ...pay, ...change } : pay)))
  const addPay = (method: PayMethod) => {
    setPays((current) => [
      ...current,
      {
        key: next,
        method,
        amount: rest > 0 && current.every((pay) => pay.amount.trim()) ? d3(rest) : "",
        due: method === "TRAITE" ? new Date(Date.now() + (customer?.paymentDays || 30) * 86_400_000).toISOString().slice(0, 10) : "",
        reference: "",
      },
    ])
    setNext((value) => value + 1)
  }
  const update = (key: number, change: Partial<Row>) => setRows((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)))

  async function submit() {
    setError(null)
    const filled = lines.filter((item) => item.product && Math.round(num(item.row.qty)) > 0)
    if (!filled.length) return setError("Ajoutez au moins un article avec une quantité")
    if (kind === "INVOICE" && !customer) return setError("Une facture se fait au nom d’un client")
    if ((rest > 0 || pays.some((pay) => pay.method === "TRAITE" || pay.method === "CHECK")) && !customer) return setError("Choisissez le client : un crédit, un chèque ou une traite doit être à son nom")
    if (over) return setError(`Règlements (${formatTnd(typed)}) supérieurs au net à payer (${formatTnd(net)})${ras ? " : décochez la retenue si le client paie le TTC" : ""}`)
    if (pays.filter((pay) => !pay.amount.trim()).length > 1) return setError("Un seul règlement peut rester sans montant (il prend le reste)")
    if (rest > 0 && !canCredit) return setError(`Il reste ${formatTnd(rest)} : sans le droit « Vente à crédit », le client doit régler le total`)
    const noDue = pays.find((pay) => pay.method === "TRAITE" && !pay.due)
    if (noDue) return setError("Indiquez l’échéance de chaque traite")
    const short = filled.find((item) => item.pieces > freeAt(item.row.productId))
    if (short) return setError(`Stock insuffisant pour ${short.product?.name} : ${freeAt(short.row.productId)} pièce(s) disponible(s)`)
    setBusy(true)
    try {
      const payload = {
        kind,
        activity: saleActivity(filled.map((item) => item.product?.activity)),
        channel: "BUREAU",
        customerId: customer?.id ?? null,
        locationId,
        idempotencyKey: crypto.randomUUID(),
        note: note.trim() || null,
        lines: filled.map((item) => ({ productId: item.row.productId, qty: Math.round(num(item.row.qty)), unit: item.row.unit, unitHtMillimes: item.net })),
        // Montant 0 = « le reste » côté serveur : le règlement laissé vide, sinon le crédit.
        payments: [
          ...pays.map((pay) => ({
            method: pay.method,
            amountMillimes: pay.amount.trim() ? Math.round(num(pay.amount) * 1000) : 0,
            dueDate: pay.due || null,
            reference: pay.reference.trim() || null,
          })),
          // Net réglé maintenant : la retenue est soldée aussi (certificat à joindre ou à réclamer). Sinon, elle le sera à l'encaissement.
          ...(ras > 0 && rest <= 0 ? [{ method: "WITHHOLDING" as const, amountMillimes: ras, dueDate: null, reference: certificate.trim() || null }] : []),
          ...(blank || rest <= 0 ? [] : [{ method: "CREDIT" as const, amountMillimes: 0, dueDate: creditDue || null, reference: null }]),
        ],
        withholding: kind === "INVOICE" && customer ? !rasOff : null,
      }
      const result = await sellAction(payload as Parameters<typeof sellAction>[0])
      if (!result.ok) throw new Error("error" in result ? result.error : "Enregistrement refusé")
      setSaved({ id: result.id, number: result.number, kind })
      window.open(`${printBase}/ventes/${result.id}/print?format=a4`, "_blank")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible")
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setSaved(null)
    setRows([{ key: next, productId: "", qty: "1", unit: "CARTON", price: "", discount: "" }])
    setNext((value) => value + 1)
    setPays(canCredit ? [] : [{ key: next + 1, method: "CASH", amount: "", due: "", reference: "" }])
    setNext((value) => value + 2)
    setCreditDue("")
    setCertificate("")
    setRasOff(false)
    setNote("")
  }

  if (saved) {
    return (
      <div className="space-y-4 rounded-2xl bg-emerald-50 p-6 text-center ring-1 ring-emerald-200">
        <p className="text-lg font-bold text-emerald-900">
          {saved.kind === "INVOICE" ? "Facture" : "BL"} {saved.number} enregistré{saved.kind === "INVOICE" ? "e" : ""}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <a href={`${printBase}/ventes/${saved.id}/print?format=a4`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white">
            <Printer className="h-4 w-4" /> Imprimer (A4)
          </a>
          <a href={`${printBase}/ventes/${saved.id}/print?format=a4&vue=1`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
            <Eye className="h-4 w-4" /> Afficher
          </a>
          <button type="button" onClick={reset} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
            <RotateCcw className="h-4 w-4" /> Nouvelle pièce
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Pièce</span>
          <span className="flex h-11 rounded-xl bg-slate-100 p-1">
            {kinds.map((value) => (
              <button key={value} type="button" onClick={() => setKind(value)} className={`rounded-lg px-4 text-sm font-semibold ${kind === value ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>
                {value === "INVOICE" ? "Facture" : "BL"}
              </button>
            ))}
          </span>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Client</span>
          <SearchSelect
            value={customerId}
            onChange={setCustomerId}
            options={customers.map((row) => ({ value: row.id, label: row.name, hint: [row.place, row.taxId ? `MF ${row.taxId}` : null].filter(Boolean).join(" · ") }))}
            placeholder="Nom, matricule, téléphone…"
          />
          {customer ? (
            <span className={`mt-1 block text-xs ${overLimit ? "font-semibold text-rose-700" : "text-slate-500"}`}>
              Doit {formatTnd(customer.openMillimes)}
              {customer.creditLimitMillimes ? ` · plafond ${formatTnd(customer.creditLimitMillimes)}` : " · sans plafond"} · paie à {customer.paymentDays} j
              {customer.withholdingApplies ? " · applique la retenue à la source" : ""}
              {overLimit ? " · plafond dépassé avec cette pièce" : ""}
            </span>
          ) : null}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Sortie de stock</span>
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
        <div className={`hidden gap-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 lg:grid ${COLUMNS}`}>
          <span>Article</span>
          <span className="text-right">Qté</span>
          <span>Unité</span>
          <span className="text-right">PU HT</span>
          <span className="text-right">Remise %</span>
          <span className="text-right">TVA</span>
          <span className="text-right">Total HT</span>
          <span className="text-right">TTC</span>
          <span />
        </div>
        {lines.map(({ row, product, ht: lineHt, ttc, pieces, catalogPrice }) => {
          const free = product ? freeAt(product.id) : 0
          const label = (text: string) => <span className="mb-1 block text-[11px] font-medium text-slate-400 lg:hidden">{text}</span>
          return (
            <div key={row.key} className={`grid grid-cols-2 items-start gap-2 rounded-xl p-2.5 ring-1 sm:grid-cols-4 lg:items-center lg:p-2 ${COLUMNS} ${product && pieces > free ? "bg-rose-50 ring-rose-200" : "bg-slate-50 ring-slate-200/70 lg:bg-white"}`}>
              <div className="col-span-2 min-w-0 sm:col-span-4 lg:col-span-1">
                {label("Article")}
                <SearchSelect
                  value={row.productId}
                  onChange={(value) => update(row.key, { productId: value, unit: "CARTON", price: "", discount: "" })}
                  options={products.map((item) => ({ value: item.id, label: item.name, hint: `${item.sku} · ${freeAt(item.id)} pièce(s) en stock` }))}
                  placeholder="Choisir l’article…"
                />
                {product ? <p className={`mt-1 text-[11px] ${pieces > free ? "font-semibold text-rose-700" : "text-slate-400"}`}>{free} pièce(s) disponible(s){pieces > free ? " — insuffisant" : ""}</p> : null}
              </div>
              <div>
                {label("Quantité")}
                <input inputMode="numeric" value={row.qty} onChange={(event) => update(row.key, { qty: event.target.value })} className={`${cell} text-right`} />
              </div>
              <div>
                {label("Unité")}
                {product && sellsByUnit(product) ? (
                  <span className="flex h-10 rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-inset ring-slate-200">
                    {(["CARTON", "UNIT"] as const).map((unit) => (
                      <button key={unit} type="button" onClick={() => update(row.key, { unit, price: "" })} className={`flex-1 rounded-md ${row.unit === unit ? "bg-violet-600 text-white" : "text-slate-500"}`}>
                        {unit === "CARTON" ? `Ct ×${perCarton(product)}` : "Pièce"}
                      </button>
                    ))}
                  </span>
                ) : (
                  <span className="flex h-10 items-center px-2 text-xs text-slate-400">{product && perCarton(product) > 1 ? `Carton ×${perCarton(product)}` : product ? "Unité" : "—"}</span>
                )}
              </div>
              <div>
                {label("PU HT")}
                <input
                  inputMode="decimal"
                  disabled={!canEditPrice}
                  value={row.price}
                  placeholder={product ? d3(catalogPrice) : "0.000"}
                  title={canEditPrice ? "Prix du client proposé ; modifiable" : "Prix catalogue (droit « Modifier le prix » nécessaire)"}
                  onChange={(event) => update(row.key, { price: event.target.value })}
                  onBlur={() => row.price.trim() && update(row.key, { price: num(row.price).toFixed(3) })}
                  className={`${cell} text-right`}
                />
              </div>
              <div>
                {label("Remise %")}
                <input inputMode="decimal" disabled={!canEditPrice} value={row.discount} placeholder="0" onChange={(event) => update(row.key, { discount: event.target.value })} className={`${cell} text-right`} />
              </div>
              <div className="text-right">
                {label("TVA")}
                <p className="flex h-10 items-center justify-end text-sm text-slate-500">{product ? `${product.vatBp / 100} %` : "—"}</p>
              </div>
              <div className="text-right">
                {label("Total HT")}
                <p className="flex h-10 items-center justify-end text-sm tabular-nums text-slate-700">{d3(lineHt)}</p>
              </div>
              <div className="text-right">
                {label("TTC")}
                <p className="flex h-10 items-center justify-end text-sm font-semibold tabular-nums text-slate-900">{d3(ttc)}</p>
              </div>
              <div className="flex items-center justify-end lg:justify-center">
                <button
                  type="button"
                  onClick={() => setRows((current) => (current.length > 1 ? current.filter((item) => item.key !== row.key) : current))}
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
        <button
          type="button"
          disabled={rows.length >= 60}
          onClick={() => {
            setRows((current) => [...current, { key: next, productId: "", qty: "1", unit: "CARTON", price: "", discount: "" }])
            setNext((value) => value + 1)
          }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Ajouter un article
        </button>
        {!canEditPrice ? <p className="text-xs text-slate-400">Prix et remises au catalogue : les modifier demande le droit « Modifier le prix de vente ».</p> : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <span className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-slate-700">Règlements reçus</span>
            <span className="text-xs text-slate-400">{canCredit ? "Ce qui n’est pas réglé passe à crédit" : "Le total doit être réglé"}</span>
          </span>
          {pays.length ? (
            <div className="space-y-2">
              {pays.map((pay) => (
                <div key={pay.key} className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200/70 sm:grid-cols-[130px_120px_minmax(0,1fr)_36px]">
                  <select value={pay.method} onChange={(event) => updatePay(pay.key, { method: event.target.value as PayMethod })} className={cell}>
                    {payMethods.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <input
                    inputMode="decimal"
                    value={pay.amount}
                    onChange={(event) => updatePay(pay.key, { amount: event.target.value })}
                    onBlur={() => pay.amount.trim() && updatePay(pay.key, { amount: num(pay.amount).toFixed(3) })}
                    placeholder={!pay.amount.trim() ? `reste ${d3(blankAmount)}` : "0.000"}
                    title="Vide = le reste à payer"
                    className={`${cell} text-right`}
                  />
                  <span className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-1">
                    {pay.method === "CHECK" || pay.method === "TRAITE" ? (
                      <input type="date" value={pay.due} onChange={(event) => updatePay(pay.key, { due: event.target.value })} title={pay.method === "TRAITE" ? "Échéance de la traite" : "Date d’encaissement du chèque"} className={cell} />
                    ) : (
                      <span />
                    )}
                    {pay.method !== "CASH" ? (
                      <input value={pay.reference} onChange={(event) => updatePay(pay.key, { reference: event.target.value })} placeholder="N° / banque" className={cell} />
                    ) : (
                      <span />
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPays((current) => current.filter((item) => item.key !== pay.key))}
                    className="col-span-2 flex h-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1 sm:w-9"
                    aria-label="Retirer ce règlement"
                    title="Retirer ce règlement"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-500 ring-1 ring-slate-200/70">Rien d’encaissé : tout le montant passe à crédit.</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {payMethods.map((item) => (
              <button
                key={item.value}
                type="button"
                disabled={pays.length >= 8}
                onClick={() => addPay(item.value)}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> {item.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {canCredit && rest > 0 ? (
              <label className="block text-[13px] font-medium text-slate-700 sm:col-span-2">
                Échéance du reste à crédit ({formatTnd(rest)})
                <input type="date" value={creditDue} onChange={(event) => setCreditDue(event.target.value)} className={`${field} mt-1.5`} />
                <span className="mt-1 block text-xs font-normal text-slate-400">Vide : selon le délai du client{customer ? ` (${customer.paymentDays} j)` : ""}.</span>
              </label>
            ) : null}
            <label className="block text-[13px] font-medium text-slate-700 sm:col-span-2">
              Note (imprimée sur la pièce)
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} className={`${field} mt-1.5`} placeholder="Bon de commande n°, livraison…" />
            </label>
          </div>
        </div>

        <dl className="space-y-1.5 self-start rounded-2xl bg-slate-50 p-4 text-sm ring-1 ring-slate-200">
          {discount > 0 ? (
            <div className="flex justify-between text-slate-500">
              <dt>Remises</dt>
              <dd className="tabular-nums">− {formatTnd(discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt className="text-slate-500">Total HT</dt>
            <dd className="tabular-nums">{formatTnd(ht)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">TVA</dt>
            <dd className="tabular-nums">{formatTnd(vat)}</dd>
          </div>
          {kind === "INVOICE" ? (
            <div className="flex justify-between">
              <dt className="text-slate-500">Timbre fiscal{bankOnly ? " (non dû : réglé par virement)" : ""}</dt>
              <dd className="tabular-nums">{formatTnd(stamp)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold">
            <dt>Total TTC</dt>
            <dd className="tabular-nums">{formatTnd(total)}</dd>
          </div>
          {rasShown && rasRule ? (
            rasDue > 0 ? (
              <>
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600">
                    <input type="checkbox" checked={!rasOff} onChange={(event) => setRasOff(!event.target.checked)} className="h-4 w-4 accent-violet-600" />
                    Retenue à la source ({formatRateBp(rasRule.rateBp)}) retenue par le client
                  </span>
                  <span className="tabular-nums">{ras ? `− ${formatTnd(ras)}` : "—"}</span>
                </label>
                {ras ? (
                  <div className="flex justify-between text-base font-bold text-violet-800">
                    <dt>Net à payer</dt>
                    <dd className="tabular-nums">{formatTnd(net)}</dd>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-xs text-slate-400">
                Retenue à la source : non applicable (facture de moins de {formatTnd(rasRule.thresholdMillimes)} TTC).
              </p>
            )
          ) : null}
          <div className="flex justify-between text-slate-600">
            <dt>Réglé maintenant</dt>
            <dd className="tabular-nums">{formatTnd(Math.min(paid, net))}</dd>
          </div>
          <div className={`flex justify-between ${rest > 0 ? "font-semibold text-amber-700" : "text-slate-600"}`}>
            <dt>Reste à crédit</dt>
            <dd className="tabular-nums">{formatTnd(rest)}</dd>
          </div>
          {ras > 0 && rest <= 0 ? (
            <label className="block pt-1 text-xs font-medium text-slate-600">
              N° du certificat de retenue (si le client l’a remis)
              <input value={certificate} onChange={(event) => setCertificate(event.target.value)} placeholder="Vide = certificat à réclamer" className={`${cell} mt-1`} />
            </label>
          ) : null}
          {ras > 0 && rest > 0 ? (
            <p className="text-xs text-slate-500">La retenue de {formatTnd(ras)} sera enregistrée avec le certificat, au règlement du client (Ventes → Encaisser).</p>
          ) : null}
          {over ? <p className="text-xs font-semibold text-rose-700">Les règlements dépassent le net à payer.</p> : null}
          {overLimit ? (
            <p className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <AlertTriangle className="h-4 w-4" /> Plafond de crédit dépassé : la pièce sera refusée sans encaissement suffisant.
            </p>
          ) : null}
          {error ? (
            <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 ring-2 ring-rose-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-base font-bold text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" strokeWidth={3} />}
            Enregistrer {kind === "INVOICE" ? "la facture" : "le BL"} et imprimer
          </button>
        </dl>
      </div>
    </div>
  )
}
