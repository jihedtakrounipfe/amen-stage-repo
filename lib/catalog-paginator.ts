export const CATALOG_PAGE_SIZE = 12

export function parseCatalogPage(value?: string | number | null) {
  const n = typeof value === "number" ? value : parseInt(String(value || "1"), 10)
  return Number.isFinite(n) && n > 0 ? n : 1
}

export function paginateCatalog<T>(items: T[], page: number, pageSize = CATALOG_PAGE_SIZE) {
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const start = (currentPage - 1) * pageSize

  return {
    items: items.slice(start, start + pageSize),
    total,
    page: currentPage,
    pageSize,
    totalPages,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + pageSize, total),
  }
}

export function catalogPageHref(
  basePath: string,
  params: Record<string, string | number | boolean | undefined | null>,
  page: number,
  repeatParams?: Record<string, string[]>,
) {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue
    if (key === "page") continue
    search.set(key, String(value))
  }

  if (repeatParams) {
    for (const [key, values] of Object.entries(repeatParams)) {
      values.forEach((value) => {
        if (value) search.append(key, value)
      })
    }
  }

  if (page > 1) search.set("page", String(page))

  const query = search.toString()
  return query ? `${basePath}?${query}` : basePath
}
