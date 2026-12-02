import {
  pickShopText,
  type ShopProduct,
  type ShopProductDetail,
  type ShopText,
} from "@/lib/amen-shop-catalog"

export type ShopKindFacet = { value: string; label: string; count: number }
export type ShopSpecFacetValue = { value: string; label: string; count: number }
export type ShopSpecFacet = {
  key: string
  label: string
  values: ShopSpecFacetValue[]
}

export type ShopDynamicFacets = {
  kinds: ShopKindFacet[]
  moqOptions: number[]
  specFacets: ShopSpecFacet[]
}

export function shopSpecFacetKey(label: ShopText): string {
  const base = (label.fr || label.en || label.ar || "spec")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base || "spec"
}

export function parseShopKindParams(kind?: string | string[]): string[] {
  if (!kind) return []
  if (Array.isArray(kind)) return kind.map((entry) => entry.trim()).filter(Boolean)
  return kind.split(",").map((entry) => entry.trim()).filter(Boolean)
}

export function parseShopSpecFilterParams(
  params: Record<string, string | string[] | undefined>,
): Record<string, string[]> {
  const specFilters: Record<string, string[]> = {}
  for (const [key, raw] of Object.entries(params)) {
    if (!key.startsWith("sf_")) continue
    const facetKey = key.slice(3)
    if (!facetKey) continue
    const values = Array.isArray(raw)
      ? raw.map((entry) => entry.trim()).filter(Boolean)
      : raw
        ? [raw.trim()].filter(Boolean)
        : []
    if (values.length) specFilters[facetKey] = values
  }
  return specFilters
}

export function productMatchesSpecFilters(
  product: ShopProduct,
  specFilters: Record<string, string[]>,
  locale?: string | null,
) {
  if (!specFilters || Object.keys(specFilters).length === 0) return true
  for (const [key, selected] of Object.entries(specFilters)) {
    if (!selected.length) continue
    const match = product.specs.some((spec) => {
      const facetKey = shopSpecFacetKey(spec.label)
      if (facetKey !== key) return false
      const value = pickShopText(spec.value, locale)
      return selected.includes(value)
    })
    if (!match) return false
  }
  return true
}

export function buildShopDynamicFacets(
  products: ShopProduct[],
  locale?: string | null,
  kindLabels?: Record<string, string>,
): ShopDynamicFacets {
  const loc = locale || "fr"
  const kindCounts = new Map<string, number>()
  const moqSet = new Set<number>()
  const facetMap = new Map<
    string,
    { label: ShopText; values: Map<string, { label: ShopText; count: number }> }
  >()

  for (const product of products) {
    if (product.kind) {
      kindCounts.set(product.kind, (kindCounts.get(product.kind) ?? 0) + 1)
    }
    if (Number.isFinite(product.moq)) moqSet.add(product.moq)

    for (const spec of product.specs) {
      const key = shopSpecFacetKey(spec.label)
      if (!key) continue
      if (!facetMap.has(key)) {
        facetMap.set(key, { label: spec.label, values: new Map() })
      }
      const facet = facetMap.get(key)!
      const valueText = pickShopText(spec.value, loc)
      if (!valueText) continue
      const bucket = facet.values.get(valueText)
      if (bucket) bucket.count += 1
      else facet.values.set(valueText, { label: spec.value, count: 1 })
    }
  }

  const kinds: ShopKindFacet[] = [...kindCounts.entries()]
    .map(([value, count]) => ({
      value,
      label: kindLabels?.[value] ?? value,
      count,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, loc))

  const excludedKeys = new Set(["marque", "type", "brand"])
  const specFacets: ShopSpecFacet[] = [...facetMap.entries()]
    .filter(([key]) => !excludedKeys.has(key))
    .map(([key, facet]) => ({
      key,
      label: pickShopText(facet.label, loc),
      values: [...facet.values.entries()]
        .map(([value, row]) => ({
          value,
          label: pickShopText(row.label, loc),
          count: row.count,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, loc)),
    }))
    .filter((facet) => facet.values.length >= 2)
    .sort((a, b) => b.values.length - a.values.length || a.label.localeCompare(b.label, loc))
    .map((facet) => ({
      ...facet,
      values: facet.values.slice(0, 24),
    }))
    .filter((facet) => facet.values.length >= 2)

  return {
    kinds,
    moqOptions: [...moqSet].sort((a, b) => a - b),
    specFacets,
  }
}

export function shopSpecFilterParamName(key: string) {
  return `sf_${key}`
}
