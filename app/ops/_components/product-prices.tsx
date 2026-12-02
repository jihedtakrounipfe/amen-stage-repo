"use client"

import { useState } from "react"

const field =
  "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-right text-base tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"

const VAT_RATES = [
  { value: 1900, label: "19 %" },
  { value: 1300, label: "13 %" },
  { value: 700, label: "7 %" },
  { value: 0, label: "Exonéré" },
]

function parse(value: string) {
  const number = Number(value.replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(number) ? number : 0
}

function fmt(value: number) {
  return value > 0 ? value.toFixed(3) : ""
}

type Tier = { key: "sell" | "semi" | "shop"; label: string; hint: string; required?: boolean }

const TIERS: Tier[] = [
  { key: "sell", label: "Gros", hint: "Détaillants, épiceries, superettes (terrain)", required: true },
  { key: "semi", label: "Semi-gros", hint: "Demi-grossistes. Vide = prix de gros", },
  { key: "shop", label: "Magasin (client final)", hint: "Comptoir et caisse magasin. Vide = prix de gros" },
]

/**
 * Prix d'un article : saisie en HT ou en TTC (l'autre se calcule), pour le gros, le semi-gros
 * et le client final, avec la marge de chaque prix quand le prix de revient est visible.
 */
export function ProductPriceFields({
  initial,
  showCost,
  showMargin = showCost,
  existing = false,
}: {
  initial: {
    sell: number
    semi: number | null
    shop: number | null
    cost: number
    vatBp: number
    unitsPerCarton?: number
    unitPremiumBp?: number
    unitSale?: boolean
  }
  showCost: boolean
  /** Marge de chaque prix (droit « Marges brutes ») ; demande aussi le prix de revient. */
  showMargin?: boolean
  /** Article déjà créé : changer les pièces par carton convertit le stock. */
  existing?: boolean
}) {
  const initialPer = Math.max(1, initial.unitsPerCarton ?? 1)
  const [per, setPer] = useState(String(initialPer))
  const [premium, setPremium] = useState(initial.unitPremiumBp ? String(initial.unitPremiumBp / 100).replace(".", ",") : "")
  const [unitSale, setUnitSale] = useState(initial.unitSale ?? true)
  const perValue = Math.max(1, Math.round(parse(per)) || 1)
  const premiumValue = Math.max(0, parse(premium))
  const piece = (cartonHt: number) => (perValue > 1 ? (cartonHt / perValue) * (1 + premiumValue / 100) : 0)
  const showPiece = perValue > 1 && unitSale
  const [vatBp, setVatBp] = useState(initial.vatBp)
  const [cost, setCost] = useState(fmt(initial.cost / 1000))
  const [ht, setHt] = useState<Record<Tier["key"], string>>({
    sell: fmt(initial.sell / 1000),
    semi: initial.semi ? fmt(initial.semi / 1000) : "",
    shop: initial.shop ? fmt(initial.shop / 1000) : "",
  })
  const rate = 1 + vatBp / 10_000
  const costValue = parse(cost)

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-slate-700">Pièces par carton</span>
            <input name="unitsPerCarton" value={per} onChange={(event) => setPer(event.target.value)} inputMode="numeric" className={field} />
            <span className="block text-[11px] text-slate-400">1 = l’article se vend tel quel. Ex. 12 : carton de 12 boîtes.</span>
          </label>
          {perValue > 1 ? (
            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-slate-700">Majoration à la pièce (%)</span>
              <input name="unitPremium" value={premium} onChange={(event) => setPremium(event.target.value)} inputMode="decimal" placeholder="0" className={field} />
              <span className="block text-[11px] text-slate-400">Prix pièce = prix carton ÷ {perValue}, plus ce pourcentage</span>
            </label>
          ) : null}
        </div>
        {perValue > 1 ? (
          <fieldset className="space-y-1.5">
            <legend className="text-[13px] font-medium text-slate-700">Comment se vend cet article ?</legend>
            {unitSale ? <input type="hidden" name="unitSale" value="1" /> : null}
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  [false, "Au carton seulement", `Groupage : le client prend le carton de ${perValue} entier`],
                  [true, "Au carton et à la pièce", "Le vendeur peut ouvrir le carton et vendre à l’unité"],
                ] as const
              ).map(([value, title, hint]) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => setUnitSale(value)}
                  className={`rounded-xl px-3 py-2.5 text-left ring-1 ring-inset transition ${unitSale === value ? "bg-violet-50 ring-2 ring-violet-500" : "bg-white ring-slate-200 hover:ring-violet-300"}`}
                >
                  <span className="block text-sm font-semibold text-slate-900">{title}</span>
                  <span className="block text-[11px] text-slate-500">{hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <input type="hidden" name="unitSale" value="1" />
        )}
        {existing && perValue !== initialPer ? (
          <fieldset className="space-y-1.5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
            <legend className="sr-only">Stock actuel</legend>
            <p className="font-semibold">Le stock actuel de cet article est compté en :</p>
            {initialPer === 1 ? (
              <>
                <label className="flex items-center gap-2">
                  <input type="radio" name="stockUnit" value="CARTON" defaultChecked className="accent-violet-600" /> cartons → il sera multiplié par {perValue} (en pièces)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="stockUnit" value="UNIT" className="accent-violet-600" /> pièces → il ne change pas
                </label>
              </>
            ) : (
              <p>pièces : il ne change pas, seul le carton est redéfini.</p>
            )}
          </fieldset>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-slate-700">TVA de l’article</span>
          <select name="vatBp" value={vatBp} onChange={(event) => setVatBp(Number(event.target.value))} className={`${field} text-left`}>
            {VAT_RATES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {showCost ? (
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-slate-700">Prix de revient HT{perValue > 1 ? " du carton" : ""} (TND)</span>
            <input name="cost" value={cost} onChange={(event) => setCost(event.target.value)} inputMode="decimal" className={field} />
            <span className="block text-[11px] text-slate-400">Recalculé à chaque réception d’achat</span>
          </label>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
        <div className="hidden grid-cols-[1fr_8rem_8rem_7rem] gap-3 bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 sm:grid">
          <span>{perValue > 1 ? `Prix du carton de ${perValue}` : "Prix de vente"}</span>
          <span className="text-right">HT</span>
          <span className="text-right">TTC</span>
          <span className="text-right">{showCost && showMargin ? "Marge" : ""}</span>
        </div>
        {TIERS.map((tier) => {
          const value = parse(ht[tier.key])
          const ttc = value > 0 ? value * rate : 0
          const margin = value > 0 && costValue > 0 ? ((value - costValue) / value) * 100 : null
          return (
            <div key={tier.key} className="grid grid-cols-2 items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0 sm:grid-cols-[1fr_8rem_8rem_7rem] sm:border-t">
              <div className="col-span-2 sm:col-span-1">
                <p className="text-sm font-semibold text-slate-900">
                  {tier.label}
                  {tier.required ? <span className="text-rose-500"> *</span> : null}
                </p>
                <p className="text-[11px] text-slate-400">{tier.hint}</p>
                {showPiece && value > 0 ? (
                  <p className="text-[11px] font-medium text-violet-700">
                    Pièce : {piece(value).toFixed(3)} HT · {(piece(value) * rate).toFixed(3)} TTC
                  </p>
                ) : null}
              </div>
              <label className="block">
                <span className="text-[11px] text-slate-400 sm:hidden">HT</span>
                <input
                  name={tier.key}
                  required={tier.required}
                  value={ht[tier.key]}
                  onChange={(event) => setHt((current) => ({ ...current, [tier.key]: event.target.value }))}
                  inputMode="decimal"
                  placeholder={tier.required ? "0,000" : "—"}
                  className={field}
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400 sm:hidden">TTC</span>
                <input
                  value={ttc > 0 ? ttc.toFixed(3) : ""}
                  onChange={(event) => {
                    const typed = parse(event.target.value)
                    setHt((current) => ({ ...current, [tier.key]: typed > 0 ? (typed / rate).toFixed(3) : "" }))
                  }}
                  inputMode="decimal"
                  placeholder="—"
                  aria-label={`Prix ${tier.label} TTC`}
                  className={`${field} bg-violet-50/50`}
                />
              </label>
              <p className={`col-span-2 text-right text-sm font-semibold tabular-nums sm:col-span-1 ${margin == null ? "text-slate-300" : margin < 0 ? "text-rose-600" : margin < 10 ? "text-amber-600" : "text-emerald-600"}`}>
                {showCost && showMargin ? (margin == null ? "—" : `${margin.toFixed(1).replace(".", ",")} %`) : ""}
                {showCost && showMargin && margin != null ? <span className="block text-[11px] font-normal text-slate-400">{(value - costValue).toFixed(3)} TND</span> : null}
              </p>
            </div>
          )
        })}
      </div>
      <p className="text-[11px] text-slate-400">Tapez le prix en HT ou en TTC : l’autre se calcule avec la TVA de l’article.</p>
    </div>
  )
}
