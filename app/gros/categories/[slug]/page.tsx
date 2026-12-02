import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { ArrowLeft } from "lucide-react"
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const catalog = await getShopCatalog()
  const category = catalog.categories.find((item) => item.slug === slug)
  if (!category) return {}
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  return {
    title: pickShopText(category.name, locale),
    description: pickShopText(category.description, locale),
  }
}

export default async function ShopCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<ShopListingSearchParams & { page?: string }>
}) {
  const { slug } = await params
  const catalog = await getShopCatalog()
  const category = catalog.categories.find((item) => item.slug === slug)
  if (!category) notFound()

  const rawParams = await searchParams
  const listing = parseShopListingParams(rawParams)
  const page = parseCatalogPage(rawParams.page)
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })
  const catalogHref = await grosPath("/gros/categories")
  const categoryHref = `${catalogHref}/${category.slug}`
  const parent = category.parentSlug
    ? catalog.categories.find((item) => item.slug === category.parentSlug)
    : undefined
  const children = catalog.categories.filter((item) => item.parentSlug === category.slug)
  const bounds = shopPriceBoundsFrom(catalog.products, "wholesale")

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
    { ...filterState, categorySlug: category.slug },
    locale,
  )
  const pagination = paginateCatalog(products, page)
  const counts = shopCategoryCountsFrom(catalog.products, catalog.categories, filterState, locale)
  const facets = buildShopFacetsForChannel(catalog.products, "wholesale", locale, category.slug, catalog.categories)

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

  const categories = catalog.categories.map((item) => ({
    slug: item.slug,
    href: `${catalogHref}/${item.slug}${shopCatalogQuery(typeNavQuery)}`,
    name: pickShopText(item.name, locale),
    count: counts[item.slug] ?? 0,
    icon: item.icon,
    parentSlug: item.parentSlug ?? null,
  }))

  const pageHref = (p: number) =>
    catalogPageHref(
      categoryHref,
      {
        q: listing.query || undefined,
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
    minPrice: listing.minPrice,
    maxPrice: listing.maxPrice,
    maxMoq: listing.maxMoq,
    sort: listing.sort,
    selectedKinds: listing.selectedKinds,
    specFilters: listing.specFilters,
  })

  return (
    <main>
      <section className="px-4 pb-6 pt-10 md:pt-12">
        <div className="mx-auto max-w-6xl">
          <Link href={parent ? `${catalogHref}/${parent.slug}` : catalogHref} className="text-sm font-medium text-[color:var(--muted)] hover:text-[color:var(--ink)]">
            <span className="inline-flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              {parent ? pickShopText(parent.name, locale) : t("category.back")}
            </span>
          </Link>
          <h1 className="mt-5 text-3xl md:text-4xl">{pickShopText(category.name, locale)}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[color:var(--muted)]">
            {pickShopText(category.description, locale)}
          </p>
          {children.length ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {children.map((child) => (
                <Link
                  key={child.slug}
                  href={`${catalogHref}/${child.slug}`}
                  className="rounded-full border border-[color:var(--line)] bg-white px-3 py-1.5 text-sm text-[color:var(--ink-soft)] hover:border-[color:var(--brand)] hover:text-[color:var(--brand)]"
                >
                  {pickShopText(child.name, locale)}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="px-4 pb-16">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
          <ShopCatalogFilters
            action={categoryHref}
            query={listing.query}
            categorie={category.slug}
            min={listing.minPrice != null ? String(listing.minPrice) : ""}
            max={listing.maxPrice != null ? String(listing.maxPrice) : ""}
            moq={listing.maxMoq != null ? String(listing.maxMoq) : ""}
            allHref={`${catalogHref}${shopCatalogQuery(typeNavQuery)}`}
            resetHref={categoryHref}
            includeCategoryField={false}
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
                {t("catalog.resultsAll", { count: pagination.total })}
              </p>
              <ShopSortSelect
                action={categoryHref}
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
