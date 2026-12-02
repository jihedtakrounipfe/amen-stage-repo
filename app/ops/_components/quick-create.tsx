"use client"

import { useEffect, useState, useTransition } from "react"
import { createPortal } from "react-dom"
import { Loader2, X } from "lucide-react"
import { quickProductAction, quickProductsAction, quickSupplierAction } from "@/app/actions/ops"
import { ACTIVITIES } from "@/lib/ops/activities"

const field =
  "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"

function Dialog({ title, description, onClose, children }: { title: string; description: string; onClose: () => void; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 space-y-3">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

function Footer({ pending, error, onSubmit, label }: { pending: boolean; error: string | null; onSubmit: () => void; label: string }) {
  return (
    <>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p> : null}
      <button
        type="button"
        disabled={pending}
        onClick={onSubmit}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 text-base font-bold text-white hover:bg-violet-700 disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
        {label}
      </button>
    </>
  )
}

export type QuickSupplier = { id: string; name: string; taxRegime: string; withholdingCode: string | null }

/** Nouveau fournisseur sans quitter la saisie (dossier marqué « à compléter »). */
export function QuickSupplierDialog({
  initialName = "",
  initialTaxId = "",
  onClose,
  onCreated,
}: {
  initialName?: string
  initialTaxId?: string
  onClose: () => void
  onCreated: (supplier: QuickSupplier) => void
}) {
  const [name, setName] = useState(initialName)
  const [taxId, setTaxId] = useState(initialTaxId)
  const [phone, setPhone] = useState("")
  const [taxRegime, setTaxRegime] = useState("REEL")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const submit = () =>
    startTransition(async () => {
      const result = await quickSupplierAction({ name, taxId, phone, taxRegime })
      if ("error" in result) return setError(result.error)
      onCreated(result.supplier)
    })

  return (
    <Dialog title="Nouveau fournisseur" description="Le dossier sera à compléter (pièces, adresse) dans Achats → Fournisseurs." onClose={onClose}>
      <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Nom ou raison sociale *" className={field} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={taxId} onChange={(event) => setTaxId(event.target.value)} placeholder="Matricule fiscal" className={field} />
        <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" placeholder="Téléphone" className={field} />
      </div>
      <select value={taxRegime} onChange={(event) => setTaxRegime(event.target.value)} className={field}>
        <option value="REEL">Réel — facture avec TVA</option>
        <option value="FORFAITAIRE">Personne physique au forfait — TTC sans TVA</option>
        <option value="EXONERE">Exonéré de TVA</option>
        <option value="ETRANGER">Étranger (import)</option>
      </select>
      <Footer pending={pending} error={error} onSubmit={submit} label="Créer et choisir" />
    </Dialog>
  )
}

export type QuickProduct = { id: string; name: string; vatBp: number; costMillimes: number; sku: string; unitsPerCarton?: number }

/** Nouvel article sans quitter la saisie. */
export function QuickProductDialog({
  initialName = "",
  initialVatBp = 1900,
  initialPer = 1,
  hint,
  onClose,
  onCreated,
}: {
  initialName?: string
  initialVatBp?: number
  initialPer?: number
  /** Ce que la facture du fournisseur dit de cet article (code, prix d'achat). */
  hint?: string
  onClose: () => void
  onCreated: (product: QuickProduct) => void
}) {
  const [name, setName] = useState(initialName)
  const [sku, setSku] = useState("")
  const [sell, setSell] = useState("")
  const [vatBp, setVatBp] = useState(initialVatBp)
  const [activity, setActivity] = useState("GROS")
  const [per, setPer] = useState(String(initialPer))
  const [unitSale, setUnitSale] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const perValue = Math.max(1, Math.round(Number(per) || 1))

  const submit = () =>
    startTransition(async () => {
      const result = await quickProductAction({ name, sku, sell: Number(sell.replace(",", ".")) || 0, vatBp, activity, perCarton: perValue, unitSale: perValue > 1 && unitSale })
      if ("error" in result) return setError(result.error)
      onCreated(result.product)
    })

  return (
    <Dialog title="Nouvel article" description={hint ? `Facture : ${hint}. Notre référence est créée automatiquement si vide.` : "Photo, prix magasin et autres détails : plus tard dans Stock."} onClose={onClose}>
      <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Nom de l’article *" className={field} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={sku} onChange={(event) => setSku(event.target.value)} placeholder="Référence (auto si vide)" className={field} />
        <input value={sell} onChange={(event) => setSell(event.target.value)} inputMode="decimal" placeholder="Prix de gros HT (TND)" className={field} />
        <select value={vatBp} onChange={(event) => setVatBp(Number(event.target.value))} className={field}>
          <option value={1900}>TVA 19 %</option>
          <option value={1300}>TVA 13 %</option>
          <option value={700}>TVA 7 %</option>
          <option value={0}>Exonéré</option>
        </select>
        <select value={activity} onChange={(event) => setActivity(event.target.value)} className={field}>
          {ACTIVITIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <label className="block text-xs font-medium text-slate-500 sm:col-span-2">
          Pièces par carton (1 = vendu tel quel)
          <input value={per} onChange={(event) => setPer(event.target.value.replace(/\D/g, ""))} inputMode="numeric" className={field} />
        </label>
      </div>
      {perValue > 1 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              [false, "Au carton seulement", `Groupage : carton de ${perValue} entier`],
              [true, "Au carton et à la pièce", "Le vendeur peut vendre à l’unité"],
            ] as const
          ).map(([value, title, hint]) => (
            <button
              key={title}
              type="button"
              onClick={() => setUnitSale(value)}
              className={`rounded-xl px-3 py-2 text-left ring-1 ring-inset ${unitSale === value ? "bg-violet-50 ring-2 ring-violet-500" : "ring-slate-200"}`}
            >
              <span className="block text-sm font-semibold text-slate-900">{title}</span>
              <span className="block text-[11px] text-slate-500">{hint}</span>
            </button>
          ))}
        </div>
      ) : null}
      <Footer pending={pending} error={error} onSubmit={submit} label="Créer et choisir" />
    </Dialog>
  )
}


export type BulkDraft = { rowKey: number; name: string; reference?: string; per: number; vatBp: number; activity: string; purchase?: string }

/**
 * Articles inconnus d'une facture fournisseur, tous dans un seul tableau : nom, pièces par carton,
 * vente au carton ou à la pièce, TVA, activité et prix de vente (facultatif). Une case décochée n'est pas créée.
 */
export function BulkProductDialog({
  drafts,
  onClose,
  onCreated,
}: {
  drafts: BulkDraft[]
  onClose: () => void
  onCreated: (created: Array<{ rowKey: number; product: QuickProduct }>) => void
}) {
  const [rows, setRows] = useState(() => drafts.map((draft) => ({ ...draft, keep: true, unitSale: false, sell: "", per: String(draft.per || 1) })))
  const [error, setError] = useState<string | null>(null)
  const [failed, setFailed] = useState<Record<number, string>>({})
  const [pending, startTransition] = useTransition()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const set = (rowKey: number, change: Partial<(typeof rows)[number]>) => setRows((current) => current.map((row) => (row.rowKey === rowKey ? { ...row, ...change } : row)))
  const kept = rows.filter((row) => row.keep)
  const cell = "block h-9 w-full rounded-lg border-0 bg-white px-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
  const grid = "lg:grid-cols-[28px_minmax(220px,2.5fr)_80px_minmax(150px,1.3fr)_90px_minmax(130px,1fr)_110px]"

  const submit = () =>
    startTransition(async () => {
      setError(null)
      const empty = kept.find((row) => row.name.trim().length < 2)
      if (empty) return setError("Chaque article coché doit avoir un nom")
      const result = await quickProductsAction(
        kept.map((row) => {
          const per = Math.max(1, Math.round(Number(row.per) || 1))
          return { rowKey: row.rowKey, name: row.name.trim(), vatBp: row.vatBp, activity: row.activity, perCarton: per, unitSale: per > 1 && row.unitSale, sell: Number(row.sell.replace(",", ".")) || 0 }
        }),
      )
      if (!result.ok) return setError("error" in result ? result.error : "Création impossible")
      setFailed(Object.fromEntries(result.errors.map((item) => [item.rowKey, item.error])))
      if (result.created.length) onCreated(result.created)
      if (!result.errors.length) onClose()
      else setRows((current) => current.filter((row) => result.errors.some((item) => item.rowKey === row.rowKey)))
    })

  if (!mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Articles à créer"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-6xl flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{rows.length} article(s) à créer</h2>
            <p className="text-xs text-slate-500">
              Pré-rempli d’après la facture (pièces par carton et activité déduites de la désignation). Vérifiez, décochez ce qui ne doit pas être créé. Notre référence est créée automatiquement.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">
          <div className={`hidden gap-2 px-1 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 lg:grid ${grid}`}>
            <span />
            <span>Nom (notre article)</span>
            <span>Pièces / ct</span>
            <span>Vente</span>
            <span>TVA</span>
            <span>Activité</span>
            <span>Prix gros HT</span>
          </div>
          <div className="space-y-2">
            {rows.map((row) => {
              const per = Math.max(1, Math.round(Number(row.per) || 1))
              return (
                <div
                  key={row.rowKey}
                  className={`grid grid-cols-2 items-center gap-2 rounded-xl p-2 ring-1 ring-inset ${grid} ${
                    failed[row.rowKey] ? "bg-rose-50 ring-rose-200" : row.keep ? "bg-slate-50 ring-slate-200" : "bg-white opacity-50 ring-slate-100"
                  }`}
                >
                  <input type="checkbox" checked={row.keep} onChange={(event) => set(row.rowKey, { keep: event.target.checked })} className="h-4 w-4 accent-violet-600" aria-label="Créer cet article" />
                  <div className="col-span-2 min-w-0 lg:col-span-1">
                    <input value={row.name} onChange={(event) => set(row.rowKey, { name: event.target.value })} className={cell} />
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {[row.reference ? `réf. fournisseur ${row.reference}` : "", row.purchase ? `achat ${row.purchase} HT` : ""].filter(Boolean).join(" · ")}
                      {failed[row.rowKey] ? <span className="font-semibold text-rose-700"> · {failed[row.rowKey]}</span> : null}
                    </p>
                  </div>
                  <label className="block text-[11px] text-slate-400">
                    <span className="lg:hidden">Pièces / carton</span>
                    <input value={row.per} onChange={(event) => set(row.rowKey, { per: event.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" className={`${cell} text-right`} />
                  </label>
                  <div className="col-span-2 lg:col-span-1">
                    {per > 1 ? (
                      <span className="flex h-9 rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-inset ring-slate-200">
                        {([false, true] as const).map((value) => (
                          <button key={String(value)} type="button" onClick={() => set(row.rowKey, { unitSale: value })} className={`flex-1 rounded-md ${row.unitSale === value ? "bg-violet-600 text-white" : "text-slate-500"}`}>
                            {value ? "Carton + pièce" : "Carton seul"}
                          </button>
                        ))}
                      </span>
                    ) : (
                      <span className="flex h-9 items-center px-2 text-xs text-slate-400">Vendu tel quel</span>
                    )}
                  </div>
                  <select value={row.vatBp} onChange={(event) => set(row.rowKey, { vatBp: Number(event.target.value) })} className={cell} aria-label="TVA">
                    <option value={1900}>19 %</option>
                    <option value={1300}>13 %</option>
                    <option value={700}>7 %</option>
                    <option value={0}>0 %</option>
                  </select>
                  <select value={row.activity} onChange={(event) => set(row.rowKey, { activity: event.target.value })} className={cell} aria-label="Activité">
                    {ACTIVITIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <input value={row.sell} onChange={(event) => set(row.rowKey, { sell: event.target.value })} inputMode="decimal" placeholder="plus tard" className={`${cell} text-right`} aria-label="Prix de vente gros HT" />
                </div>
              )
            })}
          </div>
        </div>
        <div className="border-t border-slate-100 p-4">
          <Footer pending={pending} error={error} onSubmit={submit} label={`Créer ${kept.length} article(s) et les choisir dans la facture`} />
        </div>
      </div>
    </div>,
    document.body,
  )
}
