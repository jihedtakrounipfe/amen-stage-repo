"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronDown, SlidersHorizontal, X } from "lucide-react"
import { TritonisShopProductCard } from "./product-card"
import type { TritonisShopProductRow } from "@/lib/tritonis-shop-catalog"
import {
  buildSpecFacets,
  joinListParam,
  parseSpecFilterParams,
  parseTritonisShopSpecs,
  productMatchesSpecFilters,
  slugifySpecKey,
} from "@/lib/tritonis-shop-filters"
import { productMatchesCategoryTree, nestCategoryTree } from "@/lib/shop-category-tree"

type FilterProduct = TritonisShopProductRow & { href: string; displayName: string }
type SortKey = "default" | "price-asc" | "price-desc" | "new" | "name-asc" | "name-desc"
type CategoryOption = {
  slug: string
  name: string
  count: number
  href?: string
  parentSlug?: string | null
}

function Section({
  title,
  children,
  defaultOpen = true,
}: {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="ts-side-section">
      <button type="button" className="ts-side-section__toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {title}
        <ChevronDown className={`h-4 w-4 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? <div className="ts-side-section__body">{children}</div> : null}
    </div>
  )
}

function matchesRange(price: number, min: number | null, max: number | null) {
  if (min != null && price < min) return false
  if (max != null && price > max) return false
  return true
}

export function TritonisShopCatalogFilters({
  products,
  categories = [],
  locale,
  allLabel = "Tous",
  searchPlaceholder,
  lockedCategory,
  allHref,
}: {
  products: FilterProduct[]
  categories?: CategoryOption[]
  locale: string
  allLabel?: string
  searchPlaceholder: string
  lockedCategory?: string
  allHref?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [drawer, setDrawer] = useState(false)
  const [qDraft, setQDraft] = useState(searchParams.get("q") || "")
  const searchParamsRef = useRef(searchParams)
  searchParamsRef.current = searchParams

  const query = searchParams.get("q") || ""
  const selectedCat = lockedCategory || searchParams.get("c") || ""
  const min = searchParams.get("min") || ""
  const max = searchParams.get("max") || ""
  const sort = (searchParams.get("sort") as SortKey) || "default"
  const stock = searchParams.get("stock") || ""
  const specFilters = useMemo(() => parseSpecFilterParams(searchParams.entries()), [searchParams])
  const minVal = min ? Number(min) : null
  const maxVal = max ? Number(max) : null

  useEffect(() => {
    setQDraft(query)
  }, [query])

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [drawer])

  function patchParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(searchParamsRef.current.toString())
    for (const [key, value] of Object.entries(patch)) {
      if (!value) params.delete(key)
      else params.set(key, value)
    }
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const next = qDraft.trim()
      if (next === query) return
      patchParams({ q: next || null })
    }, 280)
    return () => window.clearTimeout(handle)
  }, [qDraft, query, pathname, router])

  function clearFilters() {
    const params = new URLSearchParams()
    if (query) params.set("q", query)
    if (sort && sort !== "default") params.set("sort", sort)
    if (lockedCategory) params.set("c", lockedCategory)
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    setDrawer(false)
  }

  const q = query.trim().toLowerCase()

  const bySearch = useMemo(
    () => products.filter((p) => !q || p.displayName.toLowerCase().includes(q)),
    [products, q],
  )

  const typeCounts = useMemo(() => {
    return Object.fromEntries(
      categories.map((cat) => [
        cat.slug,
        bySearch.filter((p) => productMatchesCategoryTree(categories, [cat.slug], p.categorySlug)).length,
      ]),
    ) as Record<string, number>
  }, [categories, bySearch])

  const typeTree = useMemo(() => {
    const nested = nestCategoryTree(
      categories.map((cat) => ({
        ...cat,
        count: typeCounts[cat.slug] || 0,
      })),
    )
    return nested
      .map(({ parent, children }) => ({
        parent: { ...parent, count: typeCounts[parent.slug] || 0 },
        children: children
          .map((child) => ({ ...child, count: typeCounts[child.slug] || 0 }))
          .filter((child) => child.count > 0 || child.slug === selectedCat),
      }))
      .filter(
        ({ parent, children }) =>
          parent.count > 0 || parent.slug === selectedCat || children.some((child) => child.slug === selectedCat),
      )
  }, [categories, typeCounts, selectedCat])

  const selectedTypeName = categories.find((cat) => cat.slug === selectedCat)?.name

  const byType = useMemo(() => {
    if (!selectedCat) return bySearch
    return bySearch.filter((p) => productMatchesCategoryTree(categories, [selectedCat], p.categorySlug))
  }, [bySearch, selectedCat, categories])

  const byStock = useMemo(() => {
    if (stock === "1") return byType.filter((p) => (p.stockQty ?? 0) > 0)
    if (stock === "0") return byType.filter((p) => (p.stockQty ?? 0) <= 0)
    return byType
  }, [byType, stock])

  const byPrice = useMemo(
    () =>
      byStock.filter((p) =>
        matchesRange(
          p.price,
          Number.isFinite(minVal as number) ? minVal : null,
          Number.isFinite(maxVal as number) ? maxVal : null,
        ),
      ),
    [byStock, minVal, maxVal],
  )

  const filtered = useMemo(() => {
    const next = byPrice.filter((p) => productMatchesSpecFilters(parseTritonisShopSpecs(p.specs), specFilters))
    next.sort((a, b) => {
      if (sort === "price-asc") return a.price - b.price
      if (sort === "price-desc") return b.price - a.price
      if (sort === "new") return +new Date(b.updatedAt) - +new Date(a.updatedAt)
      if (sort === "name-asc") return a.displayName.localeCompare(b.displayName, "fr")
      if (sort === "name-desc") return b.displayName.localeCompare(a.displayName, "fr")
      return a.sortOrder - b.sortOrder || +new Date(b.updatedAt) - +new Date(a.updatedAt)
    })
    return next
  }, [byPrice, specFilters, sort])

  const specFacets = useMemo(() => {
    if (!selectedCat) return []
    return buildSpecFacets(byType)
      .filter((facet) => !["marque", "type"].includes(facet.key))
      .map((facet) => {
        const others = { ...specFilters }
        delete others[facet.key]
        const values = facet.values
          .map((row) => {
            const count = byType.filter((product) => {
              const specs = parseTritonisShopSpecs(product.specs)
              if (!productMatchesSpecFilters(specs, others)) return false
              return specs.some((spec) => slugifySpecKey(spec.label) === facet.key && spec.value === row.value)
            }).length
            return { ...row, count }
          })
          .filter((row) => row.count > 0 || (specFilters[facet.key] || []).includes(row.value))
        return { ...facet, values }
      })
      .filter((facet) => facet.values.length > 0)
  }, [selectedCat, byType, specFilters])

  const bounds = useMemo(() => {
    const all = products.map((p) => p.price)
    if (!all.length) return { lo: 0, hi: 0 }
    return { lo: Math.floor(Math.min(...all)), hi: Math.ceil(Math.max(...all)) }
  }, [products])

  const inStockCount = byType.filter((p) => {
    if (!matchesRange(p.price, minVal, maxVal)) return false
    if (!productMatchesSpecFilters(parseTritonisShopSpecs(p.specs), specFilters)) return false
    return (p.stockQty ?? 0) > 0
  }).length

  const outCount = byType.filter((p) => {
    if (!matchesRange(p.price, minVal, maxVal)) return false
    if (!productMatchesSpecFilters(parseTritonisShopSpecs(p.specs), specFilters)) return false
    return (p.stockQty ?? 0) <= 0
  }).length

  const activeCount =
    Number(Boolean(selectedCat && !lockedCategory)) +
    Number(Boolean(min || max)) +
    Number(Boolean(stock)) +
    Object.keys(specFilters).length

  function selectType(slug: string | null) {
    if (lockedCategory) return
    const params = new URLSearchParams(searchParamsRef.current.toString())
    for (const key of [...params.keys()]) {
      if (key.startsWith("sf_")) params.delete(key)
    }
    if (!slug) params.delete("c")
    else params.set("c", slug)
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  function toggleSpec(key: string, value: string) {
    const current = specFilters[key] || []
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    patchParams({ [`sf_${key}`]: joinListParam(next) })
  }

  function setRange(nextMin: number | null, nextMax: number | null) {
    patchParams({
      min: nextMin == null ? null : String(nextMin),
      max: nextMax == null ? null : String(nextMax),
    })
  }

  const sliderMin = minVal ?? bounds.lo
  const sliderMax = maxVal ?? bounds.hi

  const sidebar = (
    <aside className="ts-filter-sidebar">
      <div className="ts-filter-sidebar__head">
        <p>Filtres</p>
        <div className="flex items-center gap-2">
          {activeCount ? (
            <button type="button" className="ts-filter-clear" onClick={clearFilters}>
              Effacer
            </button>
          ) : null}
          <button type="button" className="ts-filter-close lg:hidden" onClick={() => setDrawer(false)} aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {!lockedCategory && typeTree.length ? (
        <Section title="Type de produit">
          <ul className="ts-side-list">
            <li>
              <button type="button" className={!selectedCat ? "is-active" : ""} onClick={() => selectType(null)}>
                <span>{allLabel}</span>
                <span>{bySearch.length}</span>
              </button>
            </li>
            {typeTree.map(({ parent, children }) => {
              const parentActive = selectedCat === parent.slug
              const childActive = children.some((child) => child.slug === selectedCat)
              return (
                <li key={parent.slug} className="ts-side-family">
                  <button
                    type="button"
                    className={parentActive ? "is-active" : childActive ? "is-open" : ""}
                    onClick={() => selectType(parent.slug)}
                  >
                    <span>{parent.name}</span>
                    <span>{parent.count}</span>
                  </button>
                  {children.length ? (
                    <ul className="ts-side-list ts-side-list--children">
                      {children.map((child) => (
                        <li key={child.slug}>
                          <button
                            type="button"
                            className={selectedCat === child.slug ? "is-active" : ""}
                            onClick={() => selectType(child.slug)}
                          >
                            <span>{child.name}</span>
                            <span>{child.count}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </Section>
      ) : null}

      {selectedCat ? (
        specFacets.length ? (
          specFacets.map((facet) => (
            <Section key={facet.key} title={facet.label}>
              <ul className="ts-side-list ts-side-scroll">
                {facet.values.map((row) => {
                  const active = (specFilters[facet.key] || []).includes(row.value)
                  return (
                    <li key={row.value}>
                      <label className={`ts-side-check ${active ? "is-active" : ""}`}>
                        <input type="checkbox" checked={active} onChange={() => toggleSpec(facet.key, row.value)} />
                        {row.value}
                        <span>{row.count}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </Section>
          ))
        ) : (
          <div className="ts-side-section">
            <p className="ts-side-hint px-4 pb-3">
              Aucune spécification pour {selectedTypeName || "ce type"}.
            </p>
          </div>
        )
      ) : !lockedCategory ? (
        <div className="ts-side-section">
          <p className="ts-side-hint px-4 pb-3">
            Choisissez une famille (ex. Informatique) ou un type (PC portables, Mini PC) pour voir RAM, stockage…
          </p>
        </div>
      ) : null}

      <Section title="Prix" defaultOpen={false}>
        {bounds.hi > bounds.lo ? (
          <div className="ts-dual-range">
            <input
              type="range"
              min={bounds.lo}
              max={bounds.hi}
              value={Math.min(sliderMin, sliderMax)}
              onChange={(e) => {
                const value = Number(e.target.value)
                setRange(Math.min(value, sliderMax), sliderMax)
              }}
              aria-label="Prix minimum"
            />
            <input
              type="range"
              min={bounds.lo}
              max={bounds.hi}
              value={Math.max(sliderMin, sliderMax)}
              onChange={(e) => {
                const value = Number(e.target.value)
                setRange(sliderMin, Math.max(value, sliderMin))
              }}
              aria-label="Prix maximum"
            />
          </div>
        ) : null}
        <div className="ts-side-price">
          <input
            type="number"
            min={0}
            inputMode="decimal"
            placeholder={String(bounds.lo)}
            value={min}
            onChange={(e) => setRange(e.target.value ? Number(e.target.value) : null, maxVal)}
            aria-label="Prix minimum"
          />
          <span>—</span>
          <input
            type="number"
            min={0}
            inputMode="decimal"
            placeholder={String(bounds.hi)}
            value={max}
            onChange={(e) => setRange(minVal, e.target.value ? Number(e.target.value) : null)}
            aria-label="Prix maximum"
          />
        </div>
        <p className="ts-side-hint">
          {bounds.lo} $ – {bounds.hi} $
        </p>
      </Section>

      <Section title="Disponibilité" defaultOpen={false}>
        <ul className="ts-side-list">
          <li>
            <button type="button" className={!stock ? "is-active" : ""} onClick={() => patchParams({ stock: null })}>
              <span>Tous</span>
              <span>{inStockCount + outCount}</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className={stock === "1" ? "is-active" : ""}
              onClick={() => patchParams({ stock: stock === "1" ? null : "1" })}
            >
              <span>En stock</span>
              <span>{inStockCount}</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className={stock === "0" ? "is-active" : ""}
              onClick={() => patchParams({ stock: stock === "0" ? null : "0" })}
            >
              <span>Rupture</span>
              <span>{outCount}</span>
            </button>
          </li>
        </ul>
      </Section>

      {lockedCategory && allHref ? (
        <div className="px-4 pb-3">
          <a href={allHref} className="text-sm font-medium text-[var(--ts-brand)] hover:underline">
            Voir tout le catalogue
          </a>
        </div>
      ) : null}
    </aside>
  )

  return (
    <div className="ts-catalog">
      <div className="ts-catalog-toolbar">
        <div className="relative min-w-0 flex-1">
          <input
            type="search"
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
            placeholder={searchPlaceholder}
            className="ts-catalog-search"
          />
        </div>
        <button type="button" className="ts-filter-open lg:hidden" onClick={() => setDrawer(true)}>
          <SlidersHorizontal className="h-4 w-4" />
          Filtres{activeCount ? ` (${activeCount})` : ""}
        </button>
        <p className="hidden text-sm text-[var(--ts-muted)] sm:block">
          {filtered.length} produit{filtered.length > 1 ? "s" : ""}
        </p>
        <label className="ts-catalog-sort">
          <span>Trier</span>
          <select
            value={sort}
            onChange={(e) => patchParams({ sort: e.target.value === "default" ? null : e.target.value })}
          >
            <option value="default">Pertinence</option>
            <option value="new">Plus récents</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
            <option value="name-asc">Nom A–Z</option>
            <option value="name-desc">Nom Z–A</option>
          </select>
        </label>
      </div>

      <div className="ts-catalog-layout">
        <div className="ts-catalog-sidebar">{sidebar}</div>
        {drawer ? (
          <div className="ts-filter-drawer lg:hidden">
            <button
              type="button"
              className="ts-filter-backdrop"
              aria-label="Fermer les filtres"
              onClick={() => setDrawer(false)}
            />
            {sidebar}
          </div>
        ) : null}

        <div className="ts-catalog-results min-w-0">
          <p className="mb-4 text-sm text-[var(--ts-muted)] sm:hidden">
            {filtered.length} produit{filtered.length > 1 ? "s" : ""}
          </p>
          {filtered.length ? (
            <div className="ts-catalog-grid">
              {filtered.map((product) => (
                <TritonisShopProductCard key={product.id} product={product} locale={locale} href={product.href} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[var(--ts-line)] p-12 text-center text-[var(--ts-muted)]">
              Aucun produit pour ces filtres.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
