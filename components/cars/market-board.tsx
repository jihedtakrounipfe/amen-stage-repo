import Link from "next/link"
import { getTranslations } from "next-intl/server"
import { CatalogPaginator } from "@/components/catalog-paginator"
import { CarsVehicleCard } from "@/components/cars/vehicle-card"
import { CarsHeroSearch } from "@/components/cars/hero-search"
import { CarsCatalogFilters } from "@/components/cars/catalog-filters"
import { CarsSortSelect } from "@/components/cars/sort-select"
import {
  getAmenCarsPriceBounds,
  listAmenCarsBrands,
  listAmenCarsFilterOptions,
  listAmenCarsModels,
  listAmenCarsVehicles,
  parseAmenCarsModels,
  type AmenCarsSort,
} from "@/lib/amen-cars-catalog"
import { CARS_POPULAR_BRANDS } from "@/lib/amen-cars-meta"
import { catalogPageHref, paginateCatalog, parseCatalogPage } from "@/lib/catalog-paginator"

export type CarsMarketSearch = {
  q?: string
  brand?: string
  model?: string | string[]
  fuelType?: string
  transmission?: string
  city?: string
  bodyType?: string
  minPrice?: string
  maxPrice?: string
  minYear?: string
  maxKm?: string
  sortBy?: string
  page?: string
}

function toNum(value?: string) {
  if (!value) return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

export async function CarsMarketBoard({
  searchParams,
  locale,
  action,
}: {
  searchParams: CarsMarketSearch
  locale: string
  action: string
}) {
  const t = await getTranslations({ locale, namespace: "cars" })
  const tCatalog = await getTranslations({ locale, namespace: "cars.catalog" })
  const brand = searchParams.brand || undefined
  const selectedModels = parseAmenCarsModels(searchParams.model)
  const sortBy = (searchParams.sortBy as AmenCarsSort) || "newest"
  const page = parseCatalogPage(searchParams.page)

  const [allVehicles, dbBrands, models, priceBounds, filterOptions] = await Promise.all([
    listAmenCarsVehicles(false, {
      q: searchParams.q,
      brand,
      models: selectedModels.length ? selectedModels : undefined,
      fuelType: searchParams.fuelType || undefined,
      transmission: searchParams.transmission || undefined,
      city: searchParams.city || undefined,
      bodyType: searchParams.bodyType || undefined,
      minPrice: toNum(searchParams.minPrice),
      maxPrice: toNum(searchParams.maxPrice),
      minYear: toNum(searchParams.minYear),
      maxKm: toNum(searchParams.maxKm),
      sortBy,
    }).catch(() => []),
    listAmenCarsBrands().catch(() => []),
    listAmenCarsModels(brand).catch(() => []),
    getAmenCarsPriceBounds().catch(() => ({ min: 0, max: 150000 })),
    listAmenCarsFilterOptions(brand, selectedModels.length ? selectedModels : undefined).catch(
      () => ({
        fuelTypes: [],
        transmissions: [],
        years: [],
        bodyTypes: [],
        cities: [],
        maxKmOptions: [],
      }),
    ),
  ])

  const pagination = paginateCatalog(allVehicles, page)
  const vehicles = pagination.items

  const brands = [...new Set([...dbBrands, ...CARS_POPULAR_BRANDS])].sort((a, b) =>
    a.localeCompare(b, "fr"),
  )

  const filterLabels = {
    filters: t("catalog.filters"),
    search: tCatalog("search"),
    brand: t("catalog.brand"),
    allBrands: t("catalog.allBrands"),
    model: t("catalog.model"),
    allModels: t("catalog.allModels"),
    selectBrandForModels: "Choisissez une marque pour filtrer par modèle",
    minYear: t("catalog.minYear"),
    allMinYears: t("catalog.allMinYears"),
    minPrice: t("catalog.minPrice"),
    maxPrice: t("catalog.maxPrice"),
    maxKm: t("catalog.maxKm"),
    allMaxKm: t("catalog.allMaxKm"),
    fuel: t("catalog.fuel"),
    allFuels: t("catalog.allFuels"),
    transmission: t("catalog.transmission"),
    allTransmissions: t("catalog.allTransmissions"),
    manual: t("catalog.manual"),
    auto: t("catalog.auto"),
    bodyType: t("catalog.bodyType"),
    allBodies: t("catalog.allBodies"),
    city: "Gouvernorat",
    allCities: "Tous",
    apply: t("catalog.apply"),
    reset: t("catalog.reset"),
    essence: t("fuel.essence"),
    diesel: t("fuel.diesel"),
    hybrid: t("fuel.hybrid"),
    electric: t("fuel.electric"),
    citadine: t("body.citadine"),
    berline: t("body.berline"),
    suv: t("body.suv"),
    "4x4": t("body.4x4"),
    break: t("body.break"),
    coupe: t("body.coupe"),
    monospace: t("body.monospace"),
    utilitaire: t("body.utilitaire"),
    price: t("catalog.priceRange"),
    currency: t("catalog.currency"),
  }

  const filterParams = {
    q: searchParams.q,
    brand: searchParams.brand,
    fuelType: searchParams.fuelType,
    transmission: searchParams.transmission,
    city: searchParams.city,
    bodyType: searchParams.bodyType,
    minPrice: searchParams.minPrice,
    maxPrice: searchParams.maxPrice,
    minYear: searchParams.minYear,
    maxKm: searchParams.maxKm,
    sortBy: searchParams.sortBy && searchParams.sortBy !== "newest" ? searchParams.sortBy : undefined,
  }
  const filterRepeatParams = selectedModels.length ? { model: selectedModels } : undefined

  const pageHref = (p: number) => catalogPageHref(action, filterParams, p, filterRepeatParams)

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 sm:px-0">
        <CarsHeroSearch
          action={action}
          brands={brands}
          models={models}
          params={{
            brand: searchParams.brand,
            maxPrice: searchParams.maxPrice,
          }}
          labels={{
            brand: t("catalog.brand"),
            allBrands: t("catalog.allBrands"),
            model: t("catalog.model"),
            allModels: t("catalog.allModels"),
            budget: t("catalog.maxPrice"),
            submit: t("home.searchSubmit"),
          }}
        />
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-0 sm:py-10">
        <div className="mb-6 flex flex-wrap gap-2">
          {CARS_POPULAR_BRANDS.map((name) => (
            <Link
              key={name}
              href={catalogPageHref(action, { brand: name, sortBy: searchParams.sortBy }, 1)}
              className={`cars-chip px-3 py-1.5 ${brand === name ? "cars-chip-active" : ""}`}
            >
              {name}
            </Link>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,17.5rem)_1fr] lg:gap-8 lg:items-start">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <CarsCatalogFilters
              action={action}
              params={searchParams}
              brands={brands}
              models={models}
              priceBounds={priceBounds}
              filterOptions={filterOptions}
              labels={filterLabels}
            />
          </aside>

          <div>
            <div className="mb-6 flex flex-col gap-3 border-b border-amen-gray-dark pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl font-medium text-amen-text-dark md:text-[1.65rem]">
                  {t("catalog.results", { count: pagination.total })}
                </h2>
                {pagination.total > 0 ? (
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-amen-text-soft">
                    {tCatalog("pageSummary", {
                      from: pagination.from,
                      to: pagination.to,
                      total: pagination.total,
                    })}
                  </p>
                ) : null}
              </div>
              <CarsSortSelect
                action={action}
                sortBy={sortBy}
                options={[
                  { value: "newest", label: t("catalog.sortNewest") },
                  { value: "price-asc", label: t("catalog.sortPriceAsc") },
                  { value: "price-desc", label: t("catalog.sortPriceDesc") },
                  { value: "km-asc", label: t("catalog.sortKm") },
                  { value: "year-desc", label: t("catalog.sortYear") },
                ]}
                hidden={{
                  q: searchParams.q,
                  brand: searchParams.brand,
                  model: selectedModels.length ? selectedModels : undefined,
                  fuelType: searchParams.fuelType,
                  transmission: searchParams.transmission,
                  city: searchParams.city,
                  bodyType: searchParams.bodyType,
                  minPrice: searchParams.minPrice,
                  maxPrice: searchParams.maxPrice,
                  minYear: searchParams.minYear,
                  maxKm: searchParams.maxKm,
                }}
                label={t("catalog.sort")}
              />
            </div>

            {vehicles.length ? (
              <>
                <div className="grid gap-8 sm:grid-cols-2">
                  {vehicles.map((vehicle) => (
                    <CarsVehicleCard
                      key={vehicle.id}
                      vehicle={vehicle}
                      locale={locale}
                      kmLabel={t("catalog.km")}
                      soldLabel={t("catalog.sold")}
                      onRequestLabel={t("detail.onRequest")}
                      fuelLabel={fuelLabelFor(t, vehicle.fuelType)}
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
                  variant="cars"
                  labels={{
                    prev: tCatalog("pagePrev"),
                    next: tCatalog("pageNext"),
                    summary: tCatalog("pageSummary", {
                      from: pagination.from,
                      to: pagination.to,
                      total: pagination.total,
                    }),
                  }}
                />
              </>
            ) : (
              <p className="cars-empty-panel">{t("catalog.empty")}</p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function fuelLabelFor(
  t: Awaited<ReturnType<typeof getTranslations>>,
  fuelType: string | null,
) {
  const key = fuelType?.toLowerCase()
  if (key === "essence" || key === "diesel" || key === "hybrid" || key === "electric") {
    return t(`fuel.${key}`)
  }
  return fuelType
}
