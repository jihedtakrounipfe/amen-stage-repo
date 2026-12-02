import Link from "next/link"
import { SlidersHorizontal } from "lucide-react"
import { ShopCategoryIconMark } from "./category-icon"
import { ShopPriceRangeSlider } from "./price-range-slider"
import { ShopDynamicFacetFilters } from "./shop-dynamic-facet-filters"
import type { ShopCategoryIcon } from "@/lib/amen-shop-catalog"
import type { ShopDynamicFacets } from "@/lib/shop-catalog-filters"
import { nestCategoryTree } from "@/lib/shop-category-tree"

export type ShopFilterLabels = {
  filters: string
  family: string
  all: string
  price: string
  priceMin: string
  priceMax: string
  currency: string
  moq: string
  moqAny: string
  moqMax: (n: number) => string
  productType: string
  technicalSpecs: string
  technicalHint: string
  technicalEmpty: string
  apply: string
  reset: string
}

export function shopFilterLabels(t: (key: string, values?: Record<string, string | number | Date>) => string): ShopFilterLabels {
  return {
    filters: t("catalog.filters"),
    family: t("catalog.filterFamily"),
    all: t("catalog.all"),
    price: t("catalog.filterPrice"),
    priceMin: t("catalog.priceMin"),
    priceMax: t("catalog.priceMax"),
    currency: t("common.currency"),
    moq: t("catalog.filterMoq"),
    moqAny: t("catalog.moqAny"),
    moqMax: (n) => t("catalog.moqMax", { n }),
    productType: "Type de produit",
    technicalSpecs: "Caractéristiques",
    technicalHint: "Choisissez une famille (ex. Informatique) pour affiner : PC portables, Mini PC, puis RAM, stockage…",
    technicalEmpty: "Aucune spécification pour ce type.",
    apply: t("catalog.apply"),
    reset: t("catalog.reset"),
  }
}

export function ShopCatalogFilters({
  action,
  query,
  categorie,
  min,
  max,
  moq,
  allHref,
  resetHref,
  categories,
  priceMinBound,
  priceMaxBound,
  includeCategoryField = true,
  hideMoqFilter = false,
  facets,
  selectedSpecFilters,
  labels,
}: {
  action: string
  query: string
  categorie: string
  min: string
  max: string
  moq: string
  allHref: string
  resetHref: string
  includeCategoryField?: boolean
  hideMoqFilter?: boolean
  categories: {
    slug: string
    href: string
    name: string
    count: number
    icon: ShopCategoryIcon
    parentSlug?: string | null
  }[]
  priceMinBound: number
  priceMaxBound: number
  facets: ShopDynamicFacets
  selectedSpecFilters: Record<string, string[]>
  labels: ShopFilterLabels
}) {
  const hasFacetFilters =
    Boolean(moq) || Object.values(selectedSpecFilters).some((values) => values.length > 0)
  const hasFilters = Boolean(categorie || min || max || hasFacetFilters)

  const moqOptions = hideMoqFilter ? [] : facets.moqOptions
  const moqSelectOptions = moqOptions.map((value) => ({
    value: String(value),
    label: labels.moqMax(value),
  }))
  const categoryTree = nestCategoryTree(categories)
  const typeLabel = labels.productType || labels.family
  const showTypeNav = includeCategoryField || categories.length > 0
  const selectedTypeName =
    categories.find((category) => category.slug === categorie)?.name || "ce type"

  return (
    <aside className="w-full shrink-0 lg:sticky lg:top-24 lg:w-[16.5rem]">
      <div className="shop-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[color:var(--line)] bg-[color:var(--bg-alt)] px-4 py-3">
          <SlidersHorizontal className="h-4 w-4 text-[color:var(--brand)]" />
          <p className="text-sm font-bold text-[color:var(--ink)]">{labels.filters}</p>
        </div>

        <div className="p-4">
          {showTypeNav ? (
            <>
              <p className="text-xs font-semibold text-[color:var(--ink-soft)]">{typeLabel}</p>
              <nav className="mt-2 space-y-0.5" aria-label={typeLabel}>
                <Link
                  href={allHref}
                  className={`flex items-center justify-between rounded-md px-2.5 py-2 text-sm ${
                    !categorie
                      ? "bg-[color:var(--bg-alt)] font-semibold text-[color:var(--brand)]"
                      : "text-[color:var(--ink-soft)] hover:bg-[color:var(--bg-alt)] hover:text-[color:var(--ink)]"
                  }`}
                >
                  {labels.all}
                </Link>
                {categoryTree.map(({ parent, children }) => {
                  const parentActive =
                    categorie === parent.slug || children.some((child) => child.slug === categorie)
                  return (
                    <div key={parent.slug}>
                      <Link
                        href={parent.href}
                        className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm ${
                          categorie === parent.slug
                            ? "bg-[color:var(--bg-alt)] font-semibold text-[color:var(--brand)]"
                            : parentActive
                              ? "font-semibold text-[color:var(--ink)]"
                              : "text-[color:var(--ink-soft)] hover:bg-[color:var(--bg-alt)] hover:text-[color:var(--ink)]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <ShopCategoryIconMark icon={parent.icon} className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{parent.name}</span>
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-[color:var(--muted)]">
                          {parent.count}
                        </span>
                      </Link>
                      {children.map((child) => (
                        <Link
                          key={child.slug}
                          href={child.href}
                          className={`ml-5 flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] ${
                            categorie === child.slug
                              ? "bg-[color:var(--bg-alt)] font-semibold text-[color:var(--brand)]"
                              : "text-[color:var(--ink-soft)] hover:bg-[color:var(--bg-alt)] hover:text-[color:var(--ink)]"
                          }`}
                        >
                          <span className="truncate">{child.name}</span>
                          <span className="shrink-0 text-xs tabular-nums text-[color:var(--muted)]">
                            {child.count}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )
                })}
              </nav>
            </>
          ) : null}

          <form
            action={action}
            method="get"
            className={`space-y-0 ${showTypeNav ? "mt-5 border-t border-[color:var(--line)] pt-5" : ""}`}
          >
            {query ? <input type="hidden" name="q" value={query} /> : null}
            {includeCategoryField && categorie ? (
              <input type="hidden" name="categorie" value={categorie} />
            ) : null}

            <ShopDynamicFacetFilters
              moqSelectOptions={moqSelectOptions}
              selectedMoq={moq}
              specFacets={facets.specFacets}
              selectedSpecFilters={selectedSpecFilters}
              showSpecs={Boolean(categorie)}
              labels={{
                moq: labels.moq,
                moqAny: labels.moqAny,
                technical: labels.technicalSpecs,
                technicalEmpty: `Aucune spécification pour ${selectedTypeName}.`,
              }}
            />

            {!categorie && includeCategoryField ? (
              <p className="shop-filter-hint">{labels.technicalHint}</p>
            ) : null}

            <div className="shop-filter-section">
              <ShopPriceRangeSlider
                minBound={priceMinBound}
                maxBound={priceMaxBound}
                min={min}
                max={max}
                priceLabel={labels.price}
                currencyLabel={labels.currency}
              />
            </div>

            <div className="shop-filter-actions">
              <button type="submit" className="shop-btn-accent !h-10 w-full !px-3 !text-xs">
                {labels.apply}
              </button>
              {hasFilters ? (
                <Link href={resetHref} className="shop-filter-reset">
                  {labels.reset}
                </Link>
              ) : null}
            </div>
          </form>
        </div>
      </div>
    </aside>
  )
}
