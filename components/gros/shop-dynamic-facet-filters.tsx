"use client"

import { useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { shopSpecFilterParamName } from "@/lib/shop-catalog-filters"
import type { ShopSpecFacet } from "@/lib/shop-catalog-filters"

function ShopFilterCollapsible({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="shop-filter-section">
      <button
        type="button"
        className="shop-filter-section__toggle"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <span>{title}</span>
        <ChevronDown className={`shop-filter-section__chevron ${open ? "is-open" : ""}`} aria-hidden />
      </button>
      {open ? <div className="shop-filter-section__body">{children}</div> : null}
    </div>
  )
}

export function ShopDynamicFacetFilters({
  moqSelectOptions,
  selectedMoq,
  specFacets,
  selectedSpecFilters,
  showSpecs,
  labels,
}: {
  moqSelectOptions: Array<{ value: string; label: string }>
  selectedMoq: string
  specFacets: ShopSpecFacet[]
  selectedSpecFilters: Record<string, string[]>
  showSpecs: boolean
  labels: {
    moq: string
    moqAny: string
    technical: string
    technicalEmpty: string
  }
}) {
  return (
    <div className="shop-filter-stack">
      {showSpecs ? (
        specFacets.length > 0 ? (
          <div className="shop-filter-section shop-filter-section--technical">
            <p className="shop-filter-section__heading">{labels.technical}</p>
            <div className="shop-filter-spec-list">
              {specFacets.map((facet) => {
                const selected = selectedSpecFilters[facet.key] ?? []
                return (
                  <ShopFilterCollapsible
                    key={facet.key}
                    title={facet.label}
                    defaultOpen={selected.length > 0 || specFacets.length <= 3}
                  >
                    <ul className="shop-side-list shop-side-scroll">
                      {facet.values.map((row) => {
                        const active = selected.includes(row.value)
                        return (
                          <li key={row.value}>
                            <label className={`shop-side-check${active ? " is-active" : ""}`}>
                              <input
                                type="checkbox"
                                name={shopSpecFilterParamName(facet.key)}
                                value={row.value}
                                defaultChecked={active}
                              />
                              <span className="shop-side-check__label">{row.label}</span>
                              <span className="shop-side-check__count">{row.count}</span>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  </ShopFilterCollapsible>
                )
              })}
            </div>
          </div>
        ) : (
          <p className="shop-filter-hint">{labels.technicalEmpty}</p>
        )
      ) : null}

      {moqSelectOptions.length > 0 ? (
        <div className="shop-filter-section">
          <label htmlFor="shop-filter-moq" className="shop-filter-section__label">
            {labels.moq}
          </label>
          <select
            id="shop-filter-moq"
            name="moq"
            defaultValue={selectedMoq}
            className="shop-field shop-filter-select mt-2 !h-10 !text-sm"
          >
            <option value="">{labels.moqAny}</option>
            {moqSelectOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  )
}
