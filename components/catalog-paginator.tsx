import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type CatalogPaginatorVariant = "shop" | "cars" | "trading" | "default"

export type CatalogPaginatorLabels = {
  prev: string
  next: string
  summary: string
}

const variantClass: Record<CatalogPaginatorVariant, string> = {
  shop: "catalog-paginator--shop",
  cars: "catalog-paginator--cars",
  trading: "catalog-paginator--trading",
  default: "catalog-paginator--default",
}

export function CatalogPaginator({
  page,
  totalPages,
  total,
  from,
  to,
  buildHref,
  variant = "default",
  labels,
}: {
  page: number
  totalPages: number
  total: number
  from: number
  to: number
  buildHref: (page: number) => string
  variant?: CatalogPaginatorVariant
  labels?: CatalogPaginatorLabels
}) {
  if (totalPages <= 1) return null

  const pages = pageWindow(page, totalPages)
  const summary = labels?.summary ?? `${from}–${to} sur ${total}`
  const prevLabel = labels?.prev ?? "Précédent"
  const nextLabel = labels?.next ?? "Suivant"

  return (
    <nav
      className={cn("catalog-paginator mt-10", variantClass[variant])}
      aria-label="Pagination"
    >
      <p className="catalog-paginator-summary">{summary}</p>
      <div className="catalog-paginator-controls">
        <Link
          href={buildHref(Math.max(1, page - 1))}
          className={cn("catalog-paginator-btn", page <= 1 && "is-disabled")}
          aria-disabled={page <= 1}
          tabIndex={page <= 1 ? -1 : undefined}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{prevLabel}</span>
        </Link>

        <div className="catalog-paginator-pages">
          {pages.map((p, index) =>
            p === null ? (
              <span key={`gap-${index}`} className="catalog-paginator-gap">…</span>
            ) : (
              <Link
                key={p}
                href={buildHref(p)}
                className={cn("catalog-paginator-page", p === page && "is-active")}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </Link>
            ),
          )}
        </div>

        <Link
          href={buildHref(Math.min(totalPages, page + 1))}
          className={cn("catalog-paginator-btn", page >= totalPages && "is-disabled")}
          aria-disabled={page >= totalPages}
          tabIndex={page >= totalPages ? -1 : undefined}
        >
          <span>{nextLabel}</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </nav>
  )
}

function pageWindow(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const pages: Array<number | null> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  if (start > 2) pages.push(null)
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < total - 1) pages.push(null)
  pages.push(total)

  return pages
}
