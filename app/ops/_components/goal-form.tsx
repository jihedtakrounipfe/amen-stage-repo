"use client"

import { useState } from "react"

const METRICS = [
  { value: "TURNOVER", label: "Chiffre d’affaires HT", unit: "TND", hint: "Ventes HT (avoirs déduits)." },
  { value: "MARGIN", label: "Marge brute", unit: "TND", hint: "Prix de vente HT − prix de revient." },
  { value: "COLLECTION", label: "Encaissements", unit: "TND", hint: "Argent réellement encaissé." },
  { value: "QUANTITY", label: "Quantité d’un article", unit: "unités", hint: "Unités vendues de l’article choisi." },
  { value: "VISITS", label: "Visites", unit: "visites", hint: "Passages pointés chez les clients." },
  { value: "NEW_CUSTOMERS", label: "Nouveaux clients", unit: "clients", hint: "Points de vente ouverts." },
  { value: "ACTIVE_CUSTOMERS", label: "Clients actifs", unit: "clients", hint: "Clients différents qui ont acheté." },
] as const

const field =
  "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-[15px] text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"

function Seg<T extends string>({ value, options, onChange }: { value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void }) {
  return (
    <div className="flex rounded-xl bg-slate-100 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`min-h-9 flex-1 rounded-lg px-2 text-sm font-semibold transition ${value === option.value ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** Formulaire d'objectif : pour qui, quelle période, quel indicateur, quel article, quelle cible. */
export function GoalFormFields({
  sellers,
  teams,
  products,
  defaultMonth,
  defaultYear,
  defaultPeriod = "MONTH",
}: {
  sellers: Array<{ id: string; name: string }>
  teams: Array<{ id: string; name: string }>
  products: Array<{ id: string; name: string }>
  defaultMonth: string
  defaultYear: string
  defaultPeriod?: "MONTH" | "YEAR"
}) {
  const [scope, setScope] = useState<"sellers" | "team" | "company">("sellers")
  const [period, setPeriod] = useState<"MONTH" | "YEAR">(defaultPeriod)
  const [metric, setMetric] = useState<(typeof METRICS)[number]["value"]>("TURNOVER")
  const [picked, setPicked] = useState<string[]>([])
  const info = METRICS.find((item) => item.value === metric) ?? METRICS[0]
  const productNeeded = metric === "QUANTITY"
  const productAllowed = metric === "TURNOVER" || metric === "MARGIN" || metric === "QUANTITY" || metric === "ACTIVE_CUSTOMERS"

  return (
    <div className="space-y-5">
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="period" value={period} />
      <input type="hidden" name="metric" value={metric} />

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-slate-700">Pour qui ?</p>
        <Seg
          value={scope}
          onChange={(value) => setScope(value as typeof scope)}
          options={[
            { value: "sellers", label: "Vendeur(s)" },
            { value: "team", label: "Une équipe" },
            { value: "company", label: "Toute l’équipe" },
          ]}
        />
        {scope === "sellers" ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {sellers.map((seller) => {
                const on = picked.includes(seller.id)
                return (
                  <label
                    key={seller.id}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium ring-1 ring-inset transition ${
                      on ? "bg-violet-600 text-white ring-violet-600" : "bg-white text-slate-700 ring-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="sellerUserIds"
                      value={seller.id}
                      checked={on}
                      onChange={() => setPicked((current) => (on ? current.filter((id) => id !== seller.id) : [...current, seller.id]))}
                      className="sr-only"
                    />
                    {seller.name}
                  </label>
                )
              })}
            </div>
            <div className="flex gap-3 text-xs font-semibold text-violet-700">
              <button type="button" onClick={() => setPicked(sellers.map((seller) => seller.id))}>
                Tous
              </button>
              <button type="button" onClick={() => setPicked([])}>
                Aucun
              </button>
              {picked.length > 1 ? <span className="font-normal text-slate-500">Même cible pour chacun des {picked.length} vendeurs</span> : null}
            </div>
          </div>
        ) : scope === "team" ? (
          <select name="teamId" className={field} defaultValue="">
            <option value="" disabled>
              Choisir l’équipe…
            </option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-slate-700">Période</p>
        <Seg
          value={period}
          onChange={(value) => setPeriod(value as typeof period)}
          options={[
            { value: "MONTH", label: "Un mois" },
            { value: "YEAR", label: "Une année" },
          ]}
        />
        {period === "MONTH" ? (
          <input name="month" type="month" defaultValue={defaultMonth} className={field} />
        ) : (
          <input name="year" inputMode="numeric" pattern="[0-9]{4}" defaultValue={defaultYear} className={field} />
        )}
      </div>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-slate-700">Indicateur</p>
        <div className="flex flex-wrap gap-1.5">
          {METRICS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setMetric(item.value)}
              className={`min-h-9 rounded-full px-3 text-sm font-medium transition ${
                metric === item.value ? "bg-violet-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">{info.hint}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {productAllowed ? (
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-slate-700">Article{productNeeded ? "" : " (facultatif)"}</span>
            <select name="productId" required={productNeeded} className={field} defaultValue="">
              <option value="">{productNeeded ? "Choisir l’article…" : "Tous les articles"}</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-slate-700">Cible ({info.unit})</span>
          <input name="target" required inputMode={info.unit === "TND" ? "decimal" : "numeric"} className={field} placeholder={info.unit === "TND" ? "30 000" : "120"} />
        </label>
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] font-medium text-slate-700">Note (facultatif)</span>
          <input name="note" className={field} placeholder="Lancement du nouveau format, saison de l’Aïd…" />
        </label>
      </div>
    </div>
  )
}
