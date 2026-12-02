export type ShopTreeCategory = {
  slug: string
  parentSlug?: string | null
}

export function expandCategorySlugs(
  categories: ShopTreeCategory[],
  slug?: string | null,
): string[] {
  if (!slug) return []
  const children = categories.filter((category) => category.parentSlug === slug).map((category) => category.slug)
  return [slug, ...children]
}

export function productMatchesCategoryTree(
  categories: ShopTreeCategory[],
  selectedSlugs: string[],
  productCategorySlug: string,
) {
  if (!selectedSlugs.length) return true
  const allowed = new Set(selectedSlugs.flatMap((slug) => expandCategorySlugs(categories, slug)))
  return allowed.has(productCategorySlug)
}

export function rootCategories<T extends ShopTreeCategory>(categories: T[]) {
  const roots = categories.filter((category) => !category.parentSlug)
  return roots.length ? roots : categories
}

/** Catégories de pied de page : familles principales seulement, plafonnées (footer fixe). */
export function footerCatalogCategories<T extends ShopTreeCategory>(categories: T[], limit = 6): T[] {
  const parentSlugs = new Set(
    categories.map((category) => category.parentSlug).filter((slug): slug is string => Boolean(slug)),
  )
  const parents = categories.filter((category) => parentSlugs.has(category.slug))
  if (parents.length) return parents.slice(0, limit)
  return rootCategories(categories).slice(0, limit)
}

export function nestCategoryTree<T extends ShopTreeCategory>(categories: T[]) {
  const used = new Set<string>()
  const groups = rootCategories(categories).map((parent) => {
    used.add(parent.slug)
    const children = categories.filter((category) => category.parentSlug === parent.slug)
    for (const child of children) used.add(child.slug)
    return { parent, children }
  })

  for (const category of categories) {
    if (!used.has(category.slug)) groups.push({ parent: category, children: [] })
  }

  return groups
}

export function expandedCounts(
  categories: ShopTreeCategory[],
  direct: Record<string, number>,
): Record<string, number> {
  return Object.fromEntries(
    categories.map((category) => [
      category.slug,
      expandCategorySlugs(categories, category.slug).reduce((sum, slug) => sum + (direct[slug] ?? 0), 0),
    ]),
  )
}

export function groupedCategoryOptions<T extends { slug: string; parentSlug?: string | null; label: string }>(
  categories: T[],
) {
  const used = new Set<string>()
  const options: T[] = []

  for (const { parent, children } of nestCategoryTree(categories)) {
    options.push(parent)
    used.add(parent.slug)
    for (const child of children) {
      options.push({ ...child, label: `↳ ${child.label}` })
      used.add(child.slug)
    }
  }

  for (const category of categories) {
    if (!used.has(category.slug)) options.push(category)
  }

  return options
}
