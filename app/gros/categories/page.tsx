import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { Search } from "lucide-react"
import { ShopCatalogFilters, shopFilterLabels } from "@/components/gros/catalog-filters"
import { ShopSortSelect } from "@/components/gros/shop-sort-select"
import { ShopProductCard } from "@/components/gros/product-card"
import {
  filterShopProductsFrom,
  formatShopMoq,
  formatShopPrice,
  pickShopText,
  shopCatalogQuery,
  shopCategoryCountsFrom,
  shopPriceBoundsFrom,
  shopProductInternalPath,
} from "@/lib/amen-shop-catalog"
import {
  buildShopFacetsForChannel,
  parseShopListingParams,
  shopListingHiddenFields,
  shopListingRepeatParams,
  shopListingSortOptions,
  type ShopListingSearchParams,
} from "@/lib/shop-listing-params"
import { grosPath } from "@/lib/gros-path"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { CatalogPaginator } from "@/components/catalog-paginator"
import { catalogPageHref, paginateCatalog, parseCatalogPage } from "@/lib/catalog-paginator"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros.catalog" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function ShopCatalogPage({
  searchParams,
}: {
  searchParams: Promise<ShopListingSearchParams & { page?: string }>
}) {
  const rawParams = await searchParams
  const listing = parseShopListingParams(rawParams)
  const page = parseCatalogPage(rawParams.page)
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })

  const catalogHref = await grosPath("/gros/categories")
  const catalog = await getShopCatalog()
  const bounds = shopPriceBoundsFrom(catalog.products, "wholesale")
  const categorie = listing.categorie

  const filterState = {
    query: listing.query,
    minPrice: listing.minPrice,
    maxPrice: listing.maxPrice,
    maxMoq: listing.maxMoq,
    sort: listing.sort,
    channel: "wholesale" as const,
    kinds: listing.selectedKinds.length ? listing.selectedKinds : undefined,
    specFilters: Object.keys(listing.specFilters).length ? listing.specFilters : undefined,
  }

  const products = filterShopProductsFrom(
    catalog.products,
    catalog.categories,
    { ...filterState, categorySlug: categorie },
    locale,
  )
  const pagination = paginateCatalog(products, page)
  const counts = shopCategoryCountsFrom(catalog.products, catalog.categories, filterState, locale)
  const facets = buildShopFacetsForChannel(catalog.products, "wholesale", locale, categorie, catalog.categories)

  const queryBase = {
    q: listing.query || undefined,
    min: listing.minPrice,
    max: listing.maxPrice,
    moq: listing.maxMoq,
    tri: listing.sort,
    kind: listing.selectedKinds.length ? listing.selectedKinds : undefined,
    specFilters: listing.specFilters,
  }

  const typeNavQuery = {
    q: listing.query || undefined,
    min: listing.minPrice,
    max: listing.maxPrice,
    moq: listing.maxMoq,
    tri: listing.sort,
  }

  const cards = await Promise.all(
    pagination.items.map(async (product) => ({
      id: product.id,
      href: await grosPath(shopProductInternalPath(product.id)),
      image: product.image,
      name: pickShopText(product.name, locale),
      spec: pickShopText(product.spec, locale),
      moq: formatShopMoq(product.moq, locale),
      price: formatShopPrice(product.priceTnd, locale),
    })),
  )

  const categories = catalog.categories.map((category) => ({
    slug: category.slug,
    href: `${catalogHref}${shopCatalogQuery({ ...typeNavQuery, categorie: category.slug })}`,
    name: pickShopText(category.name, locale),
    count: counts[category.slug] ?? 0,
    icon: category.icon,
    parentSlug: category.parentSlug ?? null,
  }))

  const pageHref = (p: number) =>
    catalogPageHref(
      catalogHref,
      {
        q: listing.query || undefined,
        categorie: categorie || undefined,
        min: listing.minPrice,
        max: listing.maxPrice,
        moq: listing.maxMoq,
        tri: listing.sort !== "featured" ? listing.sort : undefined,
      },
      p,
      shopListingRepeatParams(listing.selectedKinds, listing.specFilters),
    )

  const sortHidden = shopListingHiddenFields({
    query: listing.query,
    categorie,
    minPrice: listing.minPrice,
    maxPrice: listing.maxPrice,
    maxMoq: listing.maxMoq,
    sort: listing.sort,
    selectedKinds: listing.selectedKinds,
    specFilters: listing.specFilters,
  })

  return (
    <main>
      <section className="shop-section !pt-10 md:!pt-12">
        <div className="shop-container">
          <div>
            <p className="shop-eyebrow-lite">{t("catalog.badge")}</p>
            <h1 className="shop-heading mt-2">{t("catalog.title")}</h1>
            <p className="shop-lead">{t("catalog.lead")}</p>
          </div>
          <form action={catalogHref} className="mt-6 flex max-w-xl gap-2">
            {Object.entries(sortHidden).map(([key, value]) => {
              if (!value || key === "q") return null
              if (Array.isArray(value)) {
                return value.map((entry) => (
                  <input key={`${key}-${entry}`} type="hidden" name={key} value={entry} />
                ))
              }
              return <input key={key} type="hidden" name={key} value={value} />
            })}
            <input
              name="q"
              defaultValue={listing.query}
              placeholder={t("catalog.searchPlaceholder")}
              aria-label={t("catalog.searchLabel")}
              className="shop-field"
            />
            <button type="submit" className="shop-btn-accent !h-[3.15rem] !px-5 !text-sm">
              <Search className="h-4 w-4" />
              {t("catalog.searchCta")}
            </button>
          </form>
        </div>
      </section>

      <section className="shop-container pb-16">
        <div className="grid gap-6 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
          <ShopCatalogFilters
            action={catalogHref}
            query={listing.query}
            categorie={categorie || ""}
            min={listing.minPrice != null ? String(listing.minPrice) : ""}
            max={listing.maxPrice != null ? String(listing.maxPrice) : ""}
            moq={listing.maxMoq != null ? String(listing.maxMoq) : ""}
            allHref={`${catalogHref}${shopCatalogQuery(typeNavQuery)}`}
            resetHref={listing.query ? `${catalogHref}?q=${encodeURIComponent(listing.query)}` : catalogHref}
            categories={categories}
            priceMinBound={bounds.min}
            priceMaxBound={bounds.max}
            facets={facets}
            selectedSpecFilters={listing.specFilters}
            labels={shopFilterLabels(t)}
          />

          <div>
            <div className="shop-results-bar">
              <p className="shop-results-bar__count">
                {listing.query
                  ? t("catalog.resultsFor", { count: pagination.total, query: listing.query })
                  : t("catalog.resultsAll", { count: pagination.total })}
              </p>
              <ShopSortSelect
                action={catalogHref}
                sort={listing.sort}
                options={shopListingSortOptions(t, false)}
                hidden={sortHidden}
                label={t("catalog.sortLabel")}
              />
            </div>

            {cards.length ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {cards.map((product) => (
                    <ShopProductCard
                      key={product.id}
                      href={product.href}
                      image={product.image}
                      name={product.name}
                      spec={product.spec}
                      moqLabel={t("common.moq")}
                      moq={product.moq}
                      priceLabel={t("common.unitPrice")}
                      price={product.price}
                      currency={t("common.currency")}
                      cta={t("common.see")}
                    />
                  ))}
                </div>
                <CatalogPaginator
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  total={pagination.total}
                  from={pagination.from}
                  to={pagination.to}
                  buildHref={pageHref}
                  variant="shop"
                  labels={{
                    prev: t("catalog.pagePrev"),
                    next: t("catalog.pageNext"),
                    summary: t("catalog.pageSummary", {
                      from: pagination.from,
                      to: pagination.to,
                      total: pagination.total,
                    }),
                  }}
                />
              </>
            ) : (
              <p className="text-[color:var(--muted)]">{t("catalog.emptyText")}</p>
            )}
            <p className="mt-8 text-xs text-[color:var(--muted)]">{t("catalog.priceNote")}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
