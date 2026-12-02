"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, Camera, Eye, EyeOff, FileUp, Loader2, Plus, ScanText, Sparkles, Trash2 } from "lucide-react"
import { formatTnd } from "@/lib/ops/money"
import { SearchSelect } from "./search-select"
import { BulkProductDialog, QuickProductDialog, QuickSupplierDialog } from "./quick-create"
import { shrink } from "./party-scan"
import { cleanProductName, guessActivity, guessPerCarton, supplierKeyOf } from "@/lib/ops/invoice-scan"

type Row = {
  key: number
  productId: string
  qty: string
  /** Prix unitaire HT avant remise (dans la devise de la facture). */
  unit: string
  /** Remise de la ligne, en %. */
  discount: string
  vatBp: number
  pack: "CARTON" | "UNIT"
  /** Ce que la facture du fournisseur dit de la ligne. */
  designation?: string
  reference?: string
  supplierKey?: string
  sure?: boolean
  /** Pièces par carton lues ou déduites de la facture (pour créer l'article). */
  per?: number
}
type ScanLine = { productId: string; designation: string; reference: string; supplierKey: string; qty: string; unit: string; discount: string; vatBp: number; pack: "CARTON" | "UNIT"; sure: boolean; per: number }
type ScanResult = {
  ok: boolean
  error?: string
  supplierId: string | null
  scan: { supplierName: string; supplierTaxId: string; invoiceNumber: string; invoiceDate: string; currency: string; totalHt: number; totalVat: number; stamp: number; totalTtc: number; notes: string }
  lines: ScanLine[]
}

/** Montant en dinars, toujours 3 décimales (12,500). */
const d3 = (millimes: number) => (millimes / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })

const field =
  "block w-full min-h-11 rounded-xl border-0 bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"
const cellInput =
  "block h-10 w-full rounded-lg border-0 bg-white px-2 text-sm tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"

const VAT_RATES = [
  { value: 1900, label: "19 %" },
  { value: 1300, label: "13 %" },
  { value: 700, label: "7 %" },
  { value: 0, label: "0 %" },
]
const CURRENCIES = ["TND", "EUR", "USD", "CNY", "TRY", "GBP", "AED"]
const REGIME_LABEL: Record<string, string> = {
  REEL: "Régime réel : facture avec TVA",
  FORFAITAIRE: "Personne physique au forfait : facture TTC sans TVA (rien à déduire)",
  EXONERE: "Exonéré de TVA",
  ETRANGER: "Fournisseur étranger : TVA payée en douane",
}
/** Colonnes du tableau sur grand écran : article, réf. fournisseur, qté, unité, PU HT, remise, TVA, total HT, TTC, retirer. */
const COLUMNS = "lg:grid-cols-[minmax(220px,2.4fr)_minmax(90px,1fr)_72px_118px_100px_68px_80px_104px_104px_36px]"

type Supplier = { id: string; name: string; taxRegime: string; withholdingCode: string | null }
type Rule = { code: string; label: string; rateBp: number; thresholdMillimes: number; base: string }
type Product = { id: string; name: string; costMillimes: number; vatBp: number; unitsPerCarton?: number }

function num(value: string) {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(parsed) ? parsed : 0
}

const emptyRow = (key: number): Row => ({ key, productId: "", qty: "", unit: "", discount: "", vatBp: 1900, pack: "CARTON" })

/**
 * Saisie d'une facture d'achat, en tableau : fournisseur, devise, lignes (code fournisseur, quantité, unité,
 * prix HT, remise, TVA, total HT et TTC calculés), timbre, retenue à la source et net à payer en direct.
 * La facture photographiée ou importée s'affiche à côté pour vérifier ligne à ligne.
 */
export function PurchaseEntry({
  suppliers: initialSuppliers,
  products: initialProducts,
  rules,
  reception = false,
}: {
  suppliers: Supplier[]
  products: Product[]
  rules: Rule[]
  /** Bon de réception (sans facture) : stock et prix de revient, sans dette, TVA, timbre ni retenue — repris plus tard dans une facture. */
  reception?: boolean
}) {
  // Listes enrichies sur place quand on crée un fournisseur ou un article sans quitter l'achat.
  const [suppliers, setSuppliers] = useState(initialSuppliers)
  const [products, setProducts] = useState(initialProducts)
  const [creating, setCreating] = useState<{ kind: "supplier" | "product"; name: string; taxId?: string; rowKey?: number; vatBp?: number; hint?: string } | null>(null)
  /** Articles inconnus à créer ensemble, dans un tableau. */
  const [bulkOpen, setBulkOpen] = useState(false)
  const [supplierId, setSupplierId] = useState("")
  const supplier = suppliers.find((row) => row.id === supplierId)
  const regime = supplier?.taxRegime ?? "REEL"
  const noVat = regime !== "REEL"
  const [currency, setCurrency] = useState("TND")
  const [fx, setFx] = useState("1")
  const [rasCode, setRasCode] = useState("")
  const [timbre, setTimbre] = useState(!reception)
  const [fees, setFees] = useState("")
  const [customsVat, setCustomsVat] = useState("")
  const [rows, setRows] = useState<Row[]>([emptyRow(1)])
  const [invoiceRef, setInvoiceRef] = useState("")
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [scanned, setScanned] = useState<ScanResult | null>(null)
  const [preview, setPreview] = useState<{ url: string; type: string } | null>(null)
  const [showPreview, setShowPreview] = useState(true)
  const keepInput = useRef<HTMLInputElement>(null)
  const [next, setNext] = useState(2)
  const foreign = currency !== "TND"
  const rate = foreign ? num(fx) : 1
  const slot = (index: number) => (index === 0 ? "" : String(index + 1))

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url)
  }, [preview])

  /** Prix unitaire net de remise (devise de la facture). */
  const netUnit = (row: Row) => num(row.unit) * (1 - Math.min(100, Math.max(0, num(row.discount))) / 100)

  /** Montants d'une ligne, en millimes, comme les calcule l'enregistrement. */
  const lineAmounts = (row: Row) => {
    const ht = Math.round(num(row.qty) * netUnit(row) * rate * 1000)
    const vat = !noVat && !foreign ? Math.round((ht * row.vatBp) / 10_000) : 0
    return { ht, vat, ttc: ht + vat }
  }

  const totals = useMemo(() => {
    let ht = 0
    let vat = 0
    let gross = 0
    for (const row of rows) {
      const amounts = lineAmounts(row)
      ht += amounts.ht
      vat += amounts.vat
      gross += Math.round(num(row.qty) * num(row.unit) * rate * 1000)
    }
    const feeMillimes = Math.round(num(fees) * 1000)
    vat += Math.round(num(customsVat) * 1000)
    const stamp = timbre && !foreign ? 1000 : 0
    const ttc = ht + feeMillimes + vat + stamp
    const rule = rules.find((item) => item.code === (rasCode || supplier?.withholdingCode || "MARCHANDISES"))
    const applies = Boolean(rule && rule.rateBp > 0 && !foreign && ttc >= rule.thresholdMillimes)
    const base = rule?.base === "HT" ? ht + feeMillimes : ttc - stamp
    const ras = applies && rule ? Math.round((base * rule.rateBp) / 10_000) : 0
    return { ht, discount: gross - ht, fees: feeMillimes, vat, stamp, ttc, ras, net: ttc - ras, rule, applies }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rate, noVat, foreign, fees, customsVat, timbre, rules, rasCode, supplier])

  const update = (key: number, change: Partial<Row>) => setRows((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)))

  async function readInvoice(raw: File | undefined) {
    if (!raw) return
    setScanning(true)
    setScanError(null)
    try {
      const file = await shrink(raw)
      // La facture s'affiche tout de suite à côté de la saisie.
      setPreview({ url: URL.createObjectURL(file), type: file.type })
      setShowPreview(true)
      // La pièce part avec l'achat : elle est gardée dans le dossier de la facture.
      if (keepInput.current) {
        const transfer = new DataTransfer()
        transfer.items.add(file)
        keepInput.current.files = transfer.files
      }
      const body = new FormData()
      body.append("file", file)
      const response = await fetch("/api/ops/purchase-scan", { method: "POST", body })
      const data = (await response.json().catch(() => ({ ok: false, error: "Réponse illisible" }))) as ScanResult
      if (!data.ok) throw new Error(data.error || "Lecture impossible")
      setScanned(data)
      if (data.supplierId) setSupplierId(data.supplierId)
      if (data.scan.invoiceNumber) setInvoiceRef(data.scan.invoiceNumber)
      if (data.scan.currency && data.scan.currency !== "TND" && CURRENCIES.includes(data.scan.currency)) setCurrency(data.scan.currency)
      setTimbre(data.scan.stamp > 0 || data.scan.currency === "TND")
      if (data.lines.length) {
        setRows(data.lines.map((line, index) => ({ key: next + index, ...line })))
        setNext((value) => value + data.lines.length)
      }
    } catch (cause) {
      setScanError(cause instanceof Error ? cause.message : "Lecture impossible")
    } finally {
      setScanning(false)
    }
  }

  const unknownRows = rows.filter((row) => row.designation && !row.productId)
  const openProductCreation = (row: Row) =>
    setCreating({
      kind: "product",
      name: row.designation || "",
      rowKey: row.key,
      vatBp: row.vatBp,
      hint: [row.reference ? `code ${row.reference}` : "", row.unit ? `prix ${row.unit} HT` : ""].filter(Boolean).join(", ") || undefined,
    })
  const invoiceView = preview ? (
    preview.type === "application/pdf" ? (
      <object data={preview.url} type="application/pdf" className="h-[75vh] w-full rounded-xl bg-white">
        <a href={preview.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-violet-700">
          Ouvrir la facture (PDF)
        </a>
      </object>
    ) : (
      <a href={preview.url} target="_blank" rel="noreferrer" title="Ouvrir en grand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview.url} alt="Facture du fournisseur" className="w-full rounded-xl bg-white object-contain" />
      </a>
    )
  ) : null

  return (
    <div className={preview && showPreview ? "gap-6 xl:grid xl:grid-cols-[minmax(320px,2fr)_minmax(0,3.2fr)]" : ""}>
      {/* Facture affichée à côté (grand écran) */}
      {preview && showPreview ? (
        <aside className="mb-5 hidden xl:block">
          <div className="sticky top-0 max-h-[85vh] space-y-2 overflow-auto rounded-2xl bg-slate-100 p-2 ring-1 ring-slate-200">
            {invoiceView}
          </div>
        </aside>
      ) : null}

      <div className="min-w-0 space-y-5">
        <input type="hidden" name="docKind" value={foreign ? "RECEPTION" : reception ? "BR" : "FACTURE"} />
        <input type="hidden" name="timbre" value={timbre && !foreign ? "1" : "0"} />
        <input type="hidden" name="currency" value={currency} />
        <input type="hidden" name="fx" value={foreign ? fx : "1"} />
        <input ref={keepInput} type="file" name="invoiceFile" className="hidden" tabIndex={-1} aria-hidden />

        {/* Lecture de la facture par l'IA */}
        <div className="space-y-2 rounded-2xl bg-violet-50/60 p-3 ring-1 ring-violet-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-violet-900">
              <ScanText className="h-4 w-4" /> Remplir depuis la facture
            </span>
            {preview ? (
              <button type="button" onClick={() => setShowPreview((value) => !value)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPreview ? "Masquer la facture" : "Voir la facture"}
              </button>
            ) : null}
          </div>
          <p className="text-xs text-violet-800/80">Photo nette de la facture entière (ou PDF) : fournisseur, n° de facture et lignes sont pré-remplis. Vérifiez avant d’enregistrer.</p>
          <div className="flex flex-wrap gap-2">
            <label className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-3 text-sm font-semibold text-white ${scanning ? "pointer-events-none opacity-60" : "hover:bg-violet-700"}`}>
              <Camera className="h-4 w-4" /> Prendre une photo
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(event) => { readInvoice(event.target.files?.[0]); event.target.value = "" }} />
            </label>
            <label className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 ${scanning ? "pointer-events-none opacity-60" : "hover:bg-violet-50"}`}>
              <FileUp className="h-4 w-4" /> Galerie ou fichier (PDF)
              <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(event) => { readInvoice(event.target.files?.[0]); event.target.value = "" }} />
            </label>
            {scanning ? (
              <span className="inline-flex items-center gap-2 text-sm text-violet-800">
                <Loader2 className="h-4 w-4 animate-spin" /> Lecture en cours (jusqu’à 30 s)…
              </span>
            ) : null}
          </div>
          {scanError ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{scanError}</p> : null}
          {scanned ? (
            <div className="space-y-1.5 rounded-lg bg-white px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">
              <p>
                <span className="font-semibold text-slate-800">{scanned.scan.supplierName || "Fournisseur non lu"}</span>
                {scanned.scan.supplierTaxId ? ` · MF ${scanned.scan.supplierTaxId}` : ""}
                {scanned.scan.invoiceDate ? ` · facture du ${scanned.scan.invoiceDate}` : ""}
                {preview ? " · pièce jointe à l’achat" : ""}
              </p>
              {!supplierId ? (
                <p className="flex flex-wrap items-center gap-2 text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Fournisseur absent de la liste.
                  {scanned.scan.supplierName ? (
                    <button
                      type="button"
                      onClick={() => setCreating({ kind: "supplier", name: scanned.scan.supplierName, taxId: scanned.scan.supplierTaxId })}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 font-semibold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" /> Créer « {scanned.scan.supplierName} »
                    </button>
                  ) : null}
                </p>
              ) : null}
              {unknownRows.length ? (
                <p className="flex flex-wrap items-center gap-2 text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> {unknownRows.length} article(s) inconnu(s) : choisissez-les ou créez-les.
                  <button
                    type="button"
                    onClick={() => setBulkOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 font-semibold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Créer les {unknownRows.length} article(s) en une fois
                  </button>
                </p>
              ) : rows.some((row) => row.designation && !row.sure) ? (
                <p className="flex items-center gap-1 text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Lignes surlignées : article proposé d’après la désignation, à vérifier.
                </p>
              ) : null}
              {scanned.scan.notes ? <p className="text-slate-500">{scanned.scan.notes}</p> : null}
            </div>
          ) : null}
          {/* Facture sur téléphone et petit écran : dépliable */}
          {preview && showPreview ? <div className="max-h-[60vh] overflow-auto rounded-xl bg-slate-100 p-2 xl:hidden">{invoiceView}</div> : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-slate-700">Fournisseur</span>
            <SearchSelect
              name="supplierId"
              required
              value={supplierId}
              onChange={setSupplierId}
              options={suppliers.map((row) => ({ value: row.id, label: row.name }))}
              placeholder="Choisir le fournisseur…"
              onCreate={(name) => setCreating({ kind: "supplier", name, taxId: scanned?.scan.supplierTaxId })}
              createLabel="Nouveau fournisseur"
            />
            <span className={`block text-xs ${noVat ? "text-amber-700" : "text-slate-400"}`}>{REGIME_LABEL[regime] ?? regime}</span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-slate-700">{reception ? "N° du BL fournisseur" : "N° facture fournisseur"}</span>
            <input name="invoiceRef" value={invoiceRef} onChange={(event) => setInvoiceRef(event.target.value)} className={field} placeholder={reception ? "BL-…" : "FAC-…"} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-slate-700">Devise</span>
            <select value={currency} onChange={(event) => setCurrency(event.target.value)} disabled={reception} className={field}>
              {CURRENCIES.map((value) => (
                <option key={value} value={value}>
                  {value === "TND" ? "TND — dinar tunisien" : value}
                </option>
              ))}
            </select>
          </label>
          {foreign ? (
            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-slate-700">Cours (1 {currency} = ? TND)</span>
              <input value={fx} onChange={(event) => setFx(event.target.value)} inputMode="decimal" className={field} />
            </label>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-slate-700">Catégorie</span>
              <select name="category" className={field} defaultValue="MARCHANDISE">
                <option value="MARCHANDISE">Marchandise</option>
                <option value="FRAIS">Frais</option>
                <option value="SERVICE">Service</option>
              </select>
            </label>
          )}
          {foreign ? <input type="hidden" name="category" value="IMPORT" /> : null}
        </div>

        {/* Lignes : tableau sur grand écran, fiches sur téléphone */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Articles reçus au dépôt</p>
          <div className={`hidden gap-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 lg:grid ${COLUMNS}`}>
            <span>Article (notre réf.)</span>
            <span>Réf. fournisseur</span>
            <span className="text-right">Qté</span>
            <span>Unité</span>
            <span className="text-right">PU HT{foreign ? ` ${currency}` : ""}</span>
            <span className="text-right">Remise %</span>
            <span>TVA</span>
            <span className="text-right">Total HT</span>
            <span className="text-right">TTC</span>
            <span />
          </div>
          {rows.map((row, index) => {
            const product = products.find((item) => item.id === row.productId)
            const per = Math.max(1, product?.unitsPerCarton ?? 1)
            const amounts = lineAmounts(row)
            const doubtful = row.designation && (!row.productId || !row.sure)
            const label = (text: string) => <span className="mb-1 block text-[11px] font-medium text-slate-400 lg:hidden">{text}</span>
            return (
              <div
                key={row.key}
                className={`grid grid-cols-2 items-start gap-2 rounded-xl p-2.5 sm:grid-cols-4 lg:items-center lg:p-2 ${COLUMNS} ${
                  doubtful ? "bg-amber-50 ring-1 ring-amber-200" : "bg-slate-50 ring-1 ring-slate-200/70 lg:bg-white"
                }`}
              >
                {/* Champs envoyés à l'enregistrement */}
                <input type="hidden" name={`unit${slot(index)}`} value={netUnit(row) ? netUnit(row).toFixed(3) : ""} />
                <input type="hidden" name={`pack${slot(index)}`} value={per > 1 ? row.pack : "CARTON"} />
                <input type="hidden" name={`vatBp${slot(index)}`} value={noVat || foreign ? 0 : row.vatBp} />
                {row.supplierKey ? <input type="hidden" name={`skey${slot(index)}`} value={row.supplierKey} /> : null}
                {row.reference ? <input type="hidden" name={`sref${slot(index)}`} value={row.reference} /> : null}
                {row.designation ? <input type="hidden" name={`slabel${slot(index)}`} value={row.designation} /> : null}

                <div className="col-span-2 min-w-0 sm:col-span-4 lg:col-span-1">
                  {label("Article")}
                  <SearchSelect
                    name={`productId${slot(index)}`}
                    value={row.productId}
                    onChange={(value) => {
                      const chosen = products.find((item) => item.id === value)
                      update(row.key, { productId: value, vatBp: chosen?.vatBp ?? row.vatBp, sure: true })
                    }}
                    options={products.map((item) => ({ value: item.id, label: item.name }))}
                    placeholder={row.designation ? "Choisir ou créer l’article…" : "Choisir l’article…"}
                    onCreate={(name) => setCreating({ kind: "product", name: name || row.designation || "", rowKey: row.key, vatBp: row.vatBp })}
                    createLabel="Nouvel article"
                  />
                  {row.designation ? (
                    <p className={`mt-1 truncate text-[11px] ${doubtful ? "font-medium text-amber-800" : "text-slate-400"}`} title={row.designation}>
                      Facture : {row.designation}
                      {!row.productId ? (
                        <button type="button" onClick={() => openProductCreation(row)} className="ml-1.5 font-semibold text-violet-700 underline">
                          créer
                        </button>
                      ) : !row.sure ? (
                        " · à vérifier"
                      ) : null}
                    </p>
                  ) : null}
                </div>
                <div className="min-w-0">
                  {label("Réf. fournisseur")}
                  <input
                    value={row.reference ?? ""}
                    onChange={(event) => {
                      const reference = event.target.value
                      update(row.key, { reference, supplierKey: supplierKeyOf({ reference, designation: row.designation }) || undefined })
                    }}
                    placeholder="—"
                    className={cellInput}
                  />
                </div>
                <div>
                  {label("Quantité")}
                  <input inputMode="decimal" name={`qty${slot(index)}`} placeholder="0" value={row.qty} onChange={(event) => update(row.key, { qty: event.target.value })} className={`${cellInput} text-right`} />
                </div>
                <div>
                  {label("Unité")}
                  {per > 1 ? (
                    <span className="flex h-10 rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-inset ring-slate-200">
                      {(["CARTON", "UNIT"] as const).map((pack) => (
                        <button
                          key={pack}
                          type="button"
                          onClick={() => update(row.key, { pack })}
                          title={pack === "CARTON" ? `Carton de ${per}` : "Pièce"}
                          className={`flex-1 rounded-md ${row.pack === pack ? "bg-violet-600 text-white" : "text-slate-500"}`}
                        >
                          {pack === "CARTON" ? `Ct ×${per}` : "Pièce"}
                        </button>
                      ))}
                    </span>
                  ) : (
                    <span className="flex h-10 items-center px-2 text-xs text-slate-400">{product ? "Unité" : "—"}</span>
                  )}
                </div>
                <div>
                  {label("PU HT")}
                  <input
                    inputMode="decimal"
                    placeholder={(() => {
                      const cost = row.pack === "UNIT" && product ? product.costMillimes / per : product?.costMillimes ?? 0
                      return cost ? (cost / 1000).toFixed(3) : "0,000"
                    })()}
                    value={row.unit}
                    onChange={(event) => update(row.key, { unit: event.target.value })}
                    onBlur={() => {
                      if (row.unit.trim()) update(row.key, { unit: num(row.unit).toFixed(3) })
                    }}
                    className={`${cellInput} text-right`}
                  />
                </div>
                <div>
                  {label("Remise %")}
                  <input inputMode="decimal" placeholder="0" value={row.discount} onChange={(event) => update(row.key, { discount: event.target.value })} className={`${cellInput} text-right`} />
                </div>
                <div>
                  {label("TVA")}
                  <select
                    value={noVat || foreign ? 0 : row.vatBp}
                    disabled={noVat || foreign}
                    onChange={(event) => update(row.key, { vatBp: Number(event.target.value) })}
                    className={`${cellInput} disabled:bg-slate-100 disabled:text-slate-400`}
                    aria-label="TVA"
                  >
                    {VAT_RATES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-right">
                  {label("Total HT")}
                  <p className="flex h-10 items-center justify-end text-sm tabular-nums text-slate-700">{d3(amounts.ht)}</p>
                </div>
                <div className="text-right">
                  {label("TTC")}
                  <p className="flex h-10 items-center justify-end text-sm font-semibold tabular-nums text-slate-900">{d3(amounts.ttc)}</p>
                </div>
                <div className="flex items-center justify-end lg:justify-center">
                  <button
                    type="button"
                    onClick={() => setRows((current) => (current.length > 1 ? current.filter((item) => item.key !== row.key) : [emptyRow(next)]))}
                    className="flex h-10 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Retirer la ligne"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
          <button
            type="button"
            disabled={rows.length >= 30}
            onClick={() => {
              setRows((current) => [...current, emptyRow(next)])
              setNext((value) => value + 1)
            }}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Ajouter un article
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Frais, timbre, retenue */}
          <div className="grid content-start gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-slate-700">Frais d’approche (TND)</span>
              <input name="fees" value={fees} onChange={(event) => setFees(event.target.value)} inputMode="decimal" className={field} placeholder="Transport, transit…" />
            </label>
            {foreign ? (
              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-slate-700">TVA payée en douane (TND)</span>
                <input name="vat" value={customsVat} onChange={(event) => setCustomsVat(event.target.value)} inputMode="decimal" className={field} />
              </label>
            ) : reception ? null : (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end rounded-xl px-3 ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-300">
                <input type="checkbox" checked={timbre} onChange={(event) => setTimbre(event.target.checked)} className="h-4 w-4 accent-violet-600" />
                <span className="text-sm text-slate-700">Timbre fiscal (+1 TND)</span>
              </label>
            )}
            {reception ? null : (
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-[13px] font-medium text-slate-700">Retenue à la source</span>
              <select name="rasCode" value={rasCode} onChange={(event) => setRasCode(event.target.value)} className={field}>
                <option value="">Selon le fournisseur ({rules.find((rule) => rule.code === (supplier?.withholdingCode || "MARCHANDISES"))?.label ?? "achats"})</option>
                {rules.map((rule) => (
                  <option key={rule.code} value={rule.code}>
                    {(rule.rateBp / 100).toLocaleString("fr-FR")} % — {rule.label}
                    {rule.thresholdMillimes > 0 ? ` (dès ${Math.round(rule.thresholdMillimes / 1000)} TND TTC)` : ""}
                  </option>
                ))}
              </select>
            </label>
            )}
          </div>

          {/* Récapitulatif */}
          <dl className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm ring-1 ring-slate-200">
            {totals.discount > 0 ? (
              <div className="flex justify-between text-slate-500">
                <dt>Remises</dt>
                <dd className="tabular-nums">− {formatTnd(totals.discount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-slate-500">Total HT net</dt>
              <dd className="tabular-nums">{formatTnd(totals.ht)}</dd>
            </div>
            {totals.fees ? (
              <div className="flex justify-between">
                <dt className="text-slate-500">Frais d’approche</dt>
                <dd className="tabular-nums">{formatTnd(totals.fees)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-slate-500">{noVat ? "TVA (fournisseur sans TVA)" : foreign ? "TVA douane" : reception ? "TVA (comptée à la facture)" : "TVA déductible"}</dt>
              <dd className="tabular-nums">{formatTnd(totals.vat)}</dd>
            </div>
            {totals.stamp ? (
              <div className="flex justify-between">
                <dt className="text-slate-500">Timbre fiscal</dt>
                <dd className="tabular-nums">{formatTnd(totals.stamp)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold">
              <dt>Total TTC</dt>
              <dd className="tabular-nums">{formatTnd(totals.ttc)}</dd>
            </div>
            {reception ? null : (
            <div className="flex justify-between text-slate-600">
              <dt>
                Retenue à la source
                {totals.rule ? ` (${(totals.rule.rateBp / 100).toLocaleString("fr-FR")} %)` : ""}
                {!totals.applies && totals.rule && totals.rule.thresholdMillimes > 0 && !foreign ? " — sous le seuil" : ""}
              </dt>
              <dd className="tabular-nums">− {formatTnd(totals.ras)}</dd>
            </div>
            )}
            {scanned && scanned.scan.totalTtc > 0 ? (
              (() => {
                const printed = Math.round(scanned.scan.totalTtc * 1000)
                const gap = Math.abs(printed - totals.ttc)
                return (
                  <p className={`rounded-lg px-3 py-1.5 text-xs ${gap > 50 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                    TTC imprimé sur la facture : {formatTnd(printed)}
                    {gap > 50 ? ` — écart de ${formatTnd(gap)} avec le calcul : vérifiez quantités, prix et remises` : " — identique au calcul"}
                  </p>
                )
              })()
            ) : null}
            {reception ? (
              <>
                <div className="flex justify-between rounded-xl bg-violet-600 px-3 py-2 text-base font-bold text-white">
                  <dt>Marchandise reçue HT</dt>
                  <dd className="tabular-nums">{formatTnd(totals.ht + totals.fees)}</dd>
                </div>
                <p className="pt-1 text-xs text-slate-400">Le stock et le prix de revient sont mis à jour maintenant. Rien n’est dû au fournisseur tant que la réception n’est pas facturée (Achats → Facturer des réceptions).</p>
              </>
            ) : (
              <>
                <div className="flex justify-between rounded-xl bg-violet-600 px-3 py-2 text-base font-bold text-white">
                  <dt>Net à payer au fournisseur</dt>
                  <dd className="tabular-nums">{formatTnd(totals.net)}</dd>
                </div>
                <p className="pt-1 text-xs text-slate-400">La retenue est déduite à chaque règlement et donne un certificat à remettre au fournisseur.</p>
              </>
            )}
          </dl>
        </div>
      </div>

      {creating?.kind === "supplier" ? (
        <QuickSupplierDialog
          initialName={creating.name}
          initialTaxId={creating.taxId}
          onClose={() => setCreating(null)}
          onCreated={(created) => {
            setSuppliers((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name, "fr")))
            setSupplierId(created.id)
            setCreating(null)
          }}
        />
      ) : null}
      {bulkOpen ? (
        <BulkProductDialog
          drafts={unknownRows.map((row) => ({
            rowKey: row.key,
            name: cleanProductName(row.designation || ""),
            reference: row.reference,
            per: row.per || guessPerCarton(row.designation || ""),
            vatBp: row.vatBp,
            activity: guessActivity(row.designation || ""),
            purchase: row.unit || undefined,
          }))}
          onClose={() => setBulkOpen(false)}
          onCreated={(created) => {
            setProducts((current) =>
              [...current, ...created.map(({ product }) => ({ id: product.id, name: product.name, costMillimes: product.costMillimes, vatBp: product.vatBp, unitsPerCarton: product.unitsPerCarton }))].sort((a, b) => a.name.localeCompare(b.name, "fr")),
            )
            setRows((current) =>
              current.map((row) => {
                const made = created.find((item) => item.rowKey === row.key)
                return made ? { ...row, productId: made.product.id, vatBp: made.product.vatBp, sure: true } : row
              }),
            )
          }}
        />
      ) : null}
      {creating?.kind === "product" ? (
        <QuickProductDialog
          initialName={creating.name}
          initialVatBp={creating.vatBp}
          hint={creating.hint}
          onClose={() => setCreating(null)}
          onCreated={(product) => {
            setProducts((current) => [...current, { id: product.id, name: product.name, costMillimes: product.costMillimes, vatBp: product.vatBp, unitsPerCarton: product.unitsPerCarton }].sort((a, b) => a.name.localeCompare(b.name, "fr")))
            if (creating.rowKey !== undefined) update(creating.rowKey, { productId: product.id, vatBp: product.vatBp, sure: true })
            setCreating(null)
          }}
        />
      ) : null}
    </div>
  )
}
