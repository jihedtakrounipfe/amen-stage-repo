export type TritonisShopSpec = { label: string; value: string }

export type TritonisShopSpecFacet = {
  key: string
  label: string
  values: Array<{ value: string; count: number }>
}

export function slugifySpecKey(label: string) {
  return (
    label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "spec"
  )
}

export function parseTritonisShopSpecs(value: unknown): TritonisShopSpec[] {
  if (!Array.isArray(value)) return []
  const rows: TritonisShopSpec[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") continue
    const row = item as { label?: unknown; value?: unknown }
    const label = String(row.label || "").trim()
    const specValue = String(row.value || "").trim()
    if (!label || !specValue) continue
    rows.push({ label, value: specValue })
  }
  return rows
}

export function specsToLines(value: unknown) {
  return parseTritonisShopSpecs(value)
    .map((row) => `${row.label}: ${row.value}`)
    .join("\n")
}

export function linesToSpecs(text: string): TritonisShopSpec[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const split = line.split(/[:：]/)
      const label = (split.shift() || "").trim()
      const value = split.join(":").trim()
      return { label, value }
    })
    .filter((row) => row.label && row.value)
}

export function parseListParam(value: string | null) {
  if (!value) return [] as string[]
  return value.split(",").map((item) => item.trim()).filter(Boolean)
}

export function joinListParam(values: string[]) {
  return values.length ? values.join(",") : null
}

export function parseSpecFilterParams(entries: Iterable<[string, string]>) {
  const filters: Record<string, string[]> = {}
  for (const [key, value] of entries) {
    if (!key.startsWith("sf_")) continue
    const facetKey = key.slice(3)
    const values = parseListParam(value)
    if (facetKey && values.length) filters[facetKey] = values
  }
  return filters
}

export function productMatchesSpecFilters(specs: TritonisShopSpec[], filters: Record<string, string[]>) {
  const entries = Object.entries(filters).filter(([, values]) => values.length)
  if (!entries.length) return true
  return entries.every(([key, selected]) =>
    specs.some((spec) => slugifySpecKey(spec.label) === key && selected.includes(spec.value)),
  )
}

export function buildSpecFacets(products: Array<{ specs?: unknown }>): TritonisShopSpecFacet[] {
  const map = new Map<string, { label: string; values: Map<string, number> }>()
  for (const product of products) {
    for (const spec of parseTritonisShopSpecs(product.specs)) {
      const key = slugifySpecKey(spec.label)
      if (!map.has(key)) map.set(key, { label: spec.label, values: new Map() })
      const facet = map.get(key)!
      facet.values.set(spec.value, (facet.values.get(spec.value) || 0) + 1)
    }
  }
  return [...map.entries()]
    .map(([key, facet]) => ({
      key,
      label: facet.label,
      values: [...facet.values.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => a.value.localeCompare(b.value, "fr")),
    }))
    .filter((facet) => facet.values.length > 1)
    .sort((a, b) => a.label.localeCompare(b.label, "fr"))
}
