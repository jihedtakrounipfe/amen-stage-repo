import { groupedCategoryOptions } from "@/lib/shop-category-tree"

function asFr(value: unknown) {
  if (!value) return ""
  if (typeof value === "string") return value
  if (typeof value === "object" && value !== null && "fr" in value) {
    return String((value as { fr?: string }).fr || "")
  }
  return ""
}

export function shopJsonFr(value: unknown) {
  return asFr(value)
}

export function shopAdminCategoryOptions(
  categories: Array<{ slug: string; name: unknown; isActive?: boolean; parentSlug?: string | null }>,
) {
  return groupedCategoryOptions(
    categories
      .filter((category) => category.isActive !== false)
      .map((category) => ({
        slug: category.slug,
        label: shopJsonFr(category.name),
        parentSlug: category.parentSlug ?? null,
      })),
  )
}

export function specsToLines(value: unknown) {
  if (!Array.isArray(value)) return ""
  return value
    .map((item) => {
      const row = item as { label?: unknown; value?: unknown }
      const label = asFr(row.label)
      const val = asFr(row.value)
      if (!label && !val) return ""
      return `${label}: ${val}`.trim()
    })
    .filter(Boolean)
    .join("\n")
}
