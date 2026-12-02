"use client"

import Link from "next/link"
import { CARS_MAX_KM_PRESETS } from "@/lib/amen-cars-ui"
import { CarsPriceRangeSlider } from "@/components/cars/price-range-slider"
import { CarsModelMultiFilter, parseSelectedModels } from "@/components/cars/model-multi-filter"
import type { AmenCarsFilterOptions } from "@/lib/amen-cars-catalog"

type CatalogParams = {
  q?: string
  brand?: string
  model?: string | string[]
  fuelType?: string
  transmission?: string
  city?: string
  bodyType?: string
  minPrice?: string
  maxPrice?: string
  minYear?: string
  maxKm?: string
  sortBy?: string
}

type CatalogFilterLabels = {
  filters: string
  search: string
  brand: string
  allBrands: string
  model: string
  selectBrandForModels: string
  minYear: string
  allMinYears: string
  minPrice: string
  maxPrice: string
  maxKm: string
  allMaxKm: string
  fuel: string
  allFuels: string
  transmission: string
  allTransmissions: string
  manual: string
  auto: string
  bodyType: string
  allBodies: string
  city: string
  allCities: string
  apply: string
  reset: string
  essence: string
  diesel: string
  hybrid: string
  electric: string
  citadine: string
  berline: string
  suv: string
  "4x4": string
  break: string
  coupe: string
  monospace: string
  utilitaire: string
  price: string
  currency: string
}

function fuelLabel(value: string, labels: CatalogFilterLabels) {
  const key = value.toLowerCase()
  if (key === "essence") return labels.essence
  if (key === "diesel") return labels.diesel
  if (key === "hybrid") return labels.hybrid
  if (key === "electric") return labels.electric
  return value
}

function bodyLabel(value: string, labels: CatalogFilterLabels) {
  const key = value as keyof CatalogFilterLabels
  if (key in labels && typeof labels[key] === "string") return labels[key] as string
  return value
}

export function CarsCatalogFilters({
  action,
  params,
  brands,
  models,
  priceBounds,
  filterOptions,
  labels,
}: {
  action: string
  params: CatalogParams
  brands: string[]
  models: string[]
  priceBounds: { min: number; max: number }
  filterOptions: AmenCarsFilterOptions
  labels: CatalogFilterLabels
}) {
  const selectClass = "cars-input mt-1.5 h-11 w-full px-3 text-sm"
  const selectedModels = parseSelectedModels(params.model)
  const brandSelected = Boolean(params.brand)
  const maxKmOptions =
    filterOptions.maxKmOptions.length > 0 ? filterOptions.maxKmOptions : CARS_MAX_KM_PRESETS

  return (
    <form method="get" action={action} className="cars-filter-panel space-y-4">
      <div className="cars-filter-panel-head">
        <p className="cars-filter-panel-title">{labels.filters}</p>
        <p className="cars-filter-panel-hint">Occasion · TND</p>
      </div>

      <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
        {labels.search}
        <input name="q" defaultValue={params.q || ""} className={selectClass} />
      </label>

      {brands.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.brand}
          <select
            name="brand"
            defaultValue={params.brand || ""}
            className={selectClass}
            onChange={(e) => {
              const form = e.currentTarget.form
              if (!form) return
              form.querySelectorAll('input[name="model"]').forEach((input) => {
                if (input instanceof HTMLInputElement) input.checked = false
              })
              form.requestSubmit()
            }}
          >
            <option value="">{labels.allBrands}</option>
            {brands.map((brand) => (
              <option key={brand} value={brand}>{brand}</option>
            ))}
          </select>
        </label>
      ) : null}

      <div className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
        {labels.model}
        <CarsModelMultiFilter
          options={models}
          selected={selectedModels}
          disabled={!brandSelected}
          hint={labels.selectBrandForModels}
        />
        {brandSelected && selectedModels.length > 0 ? (
          <p className="mt-1.5 text-[10px] cars-muted">
            {selectedModels.length} sélection{selectedModels.length > 1 ? "s" : ""}
          </p>
        ) : null}
      </div>

      <CarsPriceRangeSlider
        minBound={priceBounds.min}
        maxBound={priceBounds.max}
        min={params.minPrice || ""}
        max={params.maxPrice || ""}
        priceLabel={labels.price}
        currencyLabel={labels.currency}
      />

      {filterOptions.years.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.minYear}
          <select name="minYear" defaultValue={params.minYear || ""} className={selectClass}>
            <option value="">{labels.allMinYears}</option>
            {filterOptions.years.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </label>
      ) : null}

      {maxKmOptions.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.maxKm}
          <select name="maxKm" defaultValue={params.maxKm || ""} className={selectClass}>
            <option value="">{labels.allMaxKm}</option>
            {maxKmOptions.map((km) => (
              <option key={km} value={km}>
                {km.toLocaleString("fr-TN")} km
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {filterOptions.fuelTypes.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.fuel}
          <select name="fuelType" defaultValue={params.fuelType || ""} className={selectClass}>
            <option value="">{labels.allFuels}</option>
            {filterOptions.fuelTypes.map((fuel) => (
              <option key={fuel} value={fuel}>{fuelLabel(fuel, labels)}</option>
            ))}
          </select>
        </label>
      ) : null}

      {filterOptions.transmissions.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.transmission}
          <select name="transmission" defaultValue={params.transmission || ""} className={selectClass}>
            <option value="">{labels.allTransmissions}</option>
            {filterOptions.transmissions.map((transmission) => (
              <option key={transmission} value={transmission}>
                {transmission === "Manuelle" ? labels.manual : transmission === "Automatique" ? labels.auto : transmission}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {filterOptions.bodyTypes.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.bodyType}
          <select name="bodyType" defaultValue={params.bodyType || ""} className={selectClass}>
            <option value="">{labels.allBodies}</option>
            {filterOptions.bodyTypes.map((type) => (
              <option key={type} value={type}>{bodyLabel(type, labels)}</option>
            ))}
          </select>
        </label>
      ) : null}

      {filterOptions.cities.length > 0 ? (
        <label className="block text-xs font-medium uppercase tracking-[0.12em] cars-muted">
          {labels.city}
          <select name="city" defaultValue={params.city || ""} className={selectClass}>
            <option value="">{labels.allCities}</option>
            {filterOptions.cities.map((city) => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
        </label>
      ) : null}

      <input type="hidden" name="sortBy" value={params.sortBy || "newest"} />

      <div className="cars-filter-actions flex gap-2 pt-2">
        <button type="submit" className="cars-accent-btn h-11 flex-1">{labels.apply}</button>
        <Link
          href={action}
          className="inline-flex h-11 items-center border border-amen-gray-dark px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
        >
          {labels.reset}
        </Link>
      </div>
    </form>
  )
}
