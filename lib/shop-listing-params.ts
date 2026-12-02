import {
  parseShopKindParams,
  parseShopSpecFilterParams,
  buildShopDynamicFacets,
  type ShopDynamicFacets,
} from "@/lib/shop-catalog-filters"
import { expandCategorySlugs } from "@/lib/shop-category-tree"
import {
  parseShopNumber,
  parseShopSort,
  SHOP_KIND_OPTIONS,
  type ShopProduct,
  type ShopProductChannel,
  type ShopProductSort,
} from "@/lib/amen-shop-catalog"

export type ShopListingSearchParams = {
  q?: string
  categorie?: string
  min?: string
  max?: string
  moq?: string
  tri?: string
  kind?: string | string[]
  [key: string]: string | string[] | undefined
}

export function parseShopListingParams(searchParams: ShopListingSearchParams) {
  const query = (searchParams.q || "").trim()
  const minPrice = parseShopNumber(searchParams.min)
  const maxPrice = parseShopNumber(searchParams.max)
  const maxMoq = parseShopNumber(searchParams.moq)
  const sort = parseShopSort(searchParams.tri)
  const selectedKinds = parseShopKindParams(searchParams.kind)
  const specFilters = parseShopSpecFilterParams(searchParams)

  return {
    query,
    categorie: searchParams.categorie || undefined,
    minPrice,
    maxPrice,
    maxMoq,
    sort,
    selectedKinds,
    specFilters,
  }
}

export function shopKindLabelMap() {
  return Object.fromEntries(SHOP_KIND_OPTIONS.map((kind) => [kind.value, kind.label]))
}

export function buildShopFacetsForChannel(
  products: ShopProduct[],
  channel: ShopProductChannel,
  locale?: string | null,
  categorie?: string,
  categories: Array<{ slug: string; parentSlug?: string | null }> = [],
): ShopDynamicFacets {
  let pool = products.filter((product) => product.channel === channel)
  if (categorie) {
    const slugs = expandCategorySlugs(categories, categorie)
    pool = pool.filter((product) => slugs.includes(product.categorySlug))
  }
  const facets = buildShopDynamicFacets(pool, locale, shopKindLabelMap())
  if (!categorie) {
    return { ...facets, specFacets: [] }
  }
  return facets
}

export function shopListingRepeatParams(
  selectedKinds: string[],
  specFilters: Record<string, string[]>,
): Record<string, string[]> {
  const repeat: Record<string, string[]> = {}
  if (selectedKinds.length) repeat.kind = selectedKinds
  for (const [key, values] of Object.entries(specFilters)) {
    if (values.length) repeat[`sf_${key}`] = values
  }
  return repeat
}

export function shopListingSortOptions(
  t: (key: string) => string,
  hideMoqSort = false,
) {
  return [
    { value: "featured", label: t("catalog.sortFeatured") },
    { value: "price-asc", label: t("catalog.sortPriceAsc") },
    { value: "price-desc", label: t("catalog.sortPriceDesc") },
    { value: "date-desc", label: t("catalog.sortDateDesc") },
    { value: "date-asc", label: t("catalog.sortDateAsc") },
    { value: "name-asc", label: t("catalog.sortNameAsc") },
    { value: "name-desc", label: t("catalog.sortNameDesc") },
    ...(hideMoqSort ? [] : [{ value: "moq-asc", label: t("catalog.sortMoqAsc") }]),
  ]
}

export function shopListingHiddenFields(params: {
  query?: string
  categorie?: string
  minPrice?: number
  maxPrice?: number
  maxMoq?: number
  sort?: ShopProductSort
  selectedKinds?: string[]
  specFilters?: Record<string, string[]>
}): Record<string, string | string[] | undefined> {
  const hidden: Record<string, string | string[] | undefined> = {
    q: params.query || undefined,
    categorie: params.categorie || undefined,
    min: params.minPrice != null ? String(params.minPrice) : undefined,
    max: params.maxPrice != null ? String(params.maxPrice) : undefined,
    moq: params.maxMoq != null ? String(params.maxMoq) : undefined,
    tri: params.sort && params.sort !== "featured" ? params.sort : undefined,
    kind: params.selectedKinds?.length ? params.selectedKinds : undefined,
  }

  for (const [key, values] of Object.entries(params.specFilters ?? {})) {
    if (values.length) hidden[`sf_${key}`] = values
  }

  return hidden
}
