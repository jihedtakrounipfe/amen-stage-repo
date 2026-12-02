"use client"

import { Search } from "lucide-react"
import { CARS_PRICE_PRESETS } from "@/lib/amen-cars-ui"

export function CarsHeroSearch({
  action,
  brands,
  models,
  params,
  labels,
}: {
  action: string
  brands: string[]
  models: string[]
  params?: {
    brand?: string
    model?: string
    maxPrice?: string
  }
  labels: {
    brand: string
    allBrands: string
    model: string
    allModels: string
    budget: string
    submit: string
  }
}) {
  const selectClass =
    "mt-1 h-11 w-full border border-amen-gray-dark bg-amen-bg px-3 text-sm text-amen-text-dark outline-none focus:border-[#0A0A0A]"

  return (
    <form
      action={action}
      method="get"
      className="border border-amen-gray-dark bg-amen-bg-card p-4 md:p-5"
    >
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="text-left text-xs font-semibold uppercase tracking-wide text-amen-text-soft">
          {labels.brand}
          <select
            name="brand"
            defaultValue={params?.brand || ""}
            className={selectClass}
            onChange={(e) => {
              const form = e.currentTarget.form
              if (!form) return
              const model = form.elements.namedItem("model")
              if (model instanceof HTMLSelectElement) model.value = ""
              form.requestSubmit()
            }}
          >
            <option value="">{labels.allBrands}</option>
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </label>
        <label className="text-left text-xs font-semibold uppercase tracking-wide text-amen-text-soft">
          {labels.model}
          <select name="model" defaultValue={params?.model || ""} className={selectClass}>
            <option value="">{labels.allModels}</option>
            {models.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </label>
        <label className="text-left text-xs font-semibold uppercase tracking-wide text-amen-text-soft">
          {labels.budget}
          <select name="maxPrice" defaultValue={params?.maxPrice || ""} className={selectClass}>
            <option value="">{labels.budget}</option>
            {CARS_PRICE_PRESETS.map((price) => (
              <option key={price} value={price}>
                {price.toLocaleString("fr-TN")} DT
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex h-11 w-full items-center justify-center gap-2 bg-[#0A0A0A] px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#E31B23]"
          >
            <Search className="h-4 w-4" />
            {labels.submit}
          </button>
        </div>
      </div>
    </form>
  )
}
