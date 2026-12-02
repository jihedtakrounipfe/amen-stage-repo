import { prisma } from "@/lib/prisma"
import { BusinessUnit, type Prisma, type Vehicle, type VehicleStatus } from "@prisma/client"
import { PUBLIC_OCCASION_STATUSES } from "@/lib/vehicle-status"
import { getCarsListingMeta } from "@/lib/amen-cars-meta"

const AMEN_CARS_WHERE = {
  businessUnit: BusinessUnit.AMEN,
  condition: "occasion",
  channel: "PUBLIC",
} as const

export type AmenCarsSort = "newest" | "price-asc" | "price-desc" | "km-asc" | "year-desc"

export type AmenCarsFilters = {
  q?: string
  brand?: string
  model?: string
  models?: string[]
  fuelType?: string
  transmission?: string
  city?: string
  bodyType?: string
  minPrice?: number
  maxPrice?: number
  minYear?: number
  maxYear?: number
  maxKm?: number
  sortBy?: AmenCarsSort
}

export { parseAmenCarsModels } from "@/lib/amen-cars-ui"

function num(value: number | undefined) {
  return value != null && Number.isFinite(value) ? value : undefined
}

export async function listAmenCarsVehicles(
  includeHidden = false,
  filters: AmenCarsFilters = {},
) {
  const status: VehicleStatus[] = includeHidden
    ? ["AVAILABLE", "SOLD", "HIDDEN"]
    : PUBLIC_OCCASION_STATUSES

  const where: Prisma.VehicleWhereInput = {
    ...AMEN_CARS_WHERE,
    status: { in: status },
  }

  const q = filters.q?.trim()
  if (q) {
    where.OR = [
      { brand: { contains: q } },
      { model: { contains: q } },
    ]
  }
  if (filters.brand) where.brand = filters.brand
  const models = filters.models?.length
    ? filters.models
    : filters.model
      ? [filters.model]
      : []
  if (models.length === 1) where.model = models[0]
  if (models.length > 1) where.model = { in: models }
  if (filters.fuelType) where.fuelType = filters.fuelType
  if (filters.transmission) where.transmission = filters.transmission
  if (filters.maxKm != null) where.mileage = { lte: filters.maxKm }

  const minPrice = num(filters.minPrice)
  const maxPrice = num(filters.maxPrice)
  if (minPrice != null || maxPrice != null) {
    where.price = {
      ...(minPrice != null ? { gte: minPrice } : {}),
      ...(maxPrice != null ? { lte: maxPrice } : {}),
    }
  }

  const minYear = num(filters.minYear)
  const maxYear = num(filters.maxYear)
  if (minYear != null || maxYear != null) {
    where.year = {
      ...(minYear != null ? { gte: minYear } : {}),
      ...(maxYear != null ? { lte: maxYear } : {}),
    }
  }

  const rows = await prisma.vehicle.findMany({
    where,
    take: 250,
  })

  const filtered = rows.filter((row) => {
    const meta = getCarsListingMeta(row.technicalInfo)
    if (filters.city && meta.governorate !== filters.city) return false
    if (filters.bodyType && meta.bodyType !== filters.bodyType) return false
    return true
  })

  return sortAmenCars(filtered, filters.sortBy || "newest")
}

function sortAmenCars(rows: Vehicle[], sortBy: AmenCarsSort) {
  const copy = [...rows]
  copy.sort((a, b) => {
    if (a.status !== b.status) return a.status === "AVAILABLE" ? -1 : 1
    switch (sortBy) {
      case "price-asc":
        return a.price - b.price
      case "price-desc":
        return b.price - a.price
      case "km-asc":
        return (a.mileage ?? 0) - (b.mileage ?? 0)
      case "year-desc":
        return b.year - a.year
      default:
        return b.createdAt.getTime() - a.createdAt.getTime()
    }
  })
  return copy
}

export async function listAmenCarsFeatured(limit = 8) {
  return prisma.vehicle.findMany({
    where: {
      ...AMEN_CARS_WHERE,
      status: "AVAILABLE",
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
  })
}

export async function getAmenCarsVehicle(id: string) {
  return prisma.vehicle.findFirst({
    where: { id, ...AMEN_CARS_WHERE, status: { in: PUBLIC_OCCASION_STATUSES } },
  })
}

export async function listAmenCarsSimilar(vehicle: {
  id: string
  brand: string
}) {
  return prisma.vehicle.findMany({
    where: {
      ...AMEN_CARS_WHERE,
      status: "AVAILABLE",
      brand: vehicle.brand,
      id: { not: vehicle.id },
    },
    orderBy: { updatedAt: "desc" },
    take: 4,
  })
}

export async function countAmenCarsPublic() {
  return prisma.vehicle.count({
    where: { ...AMEN_CARS_WHERE, status: { in: PUBLIC_OCCASION_STATUSES } },
  })
}

export async function listAmenCarsBrands() {
  const rows = await prisma.vehicle.findMany({
    where: { ...AMEN_CARS_WHERE, status: { in: PUBLIC_OCCASION_STATUSES } },
    select: { brand: true },
  })
  return [...new Set(rows.map((row) => row.brand).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  )
}

export async function listAmenCarsBrandCounts() {
  const rows = await prisma.vehicle.groupBy({
    by: ["brand"],
    where: { ...AMEN_CARS_WHERE, status: { in: PUBLIC_OCCASION_STATUSES } },
    _count: { id: true },
  })
  return rows
    .map((row) => ({ brand: row.brand, count: row._count.id }))
    .sort((a, b) => a.brand.localeCompare(b.brand, "fr"))
}

export async function listAmenCarsModels(brand?: string) {
  const rows = await prisma.vehicle.findMany({
    where: {
      ...AMEN_CARS_WHERE,
      status: { in: PUBLIC_OCCASION_STATUSES },
      ...(brand ? { brand } : {}),
    },
    select: { model: true },
  })
  return [...new Set(rows.map((row) => row.model).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  )
}

export async function getAmenCarsPriceBounds() {
  const rows = await prisma.vehicle.findMany({
    where: { ...AMEN_CARS_WHERE, status: { in: PUBLIC_OCCASION_STATUSES } },
    select: { price: true },
  })
  if (!rows.length) return { min: 0, max: 150000 }
  const prices = rows.map((row) => row.price).filter((price) => Number.isFinite(price))
  const rawMin = Math.min(...prices)
  const rawMax = Math.max(...prices)
  const min = Math.floor(rawMin / 1000) * 1000
  const max = Math.ceil(rawMax / 1000) * 1000
  return { min, max: Math.max(min, max) }
}

export type AmenCarsFilterOptions = {
  fuelTypes: string[]
  transmissions: string[]
  years: number[]
  bodyTypes: string[]
  cities: string[]
  maxKmOptions: number[]
}

/** Options de filtres dérivées du stock réel (auto-ajout si la donnée existe). */
export async function listAmenCarsFilterOptions(
  brand?: string,
  models?: string[],
): Promise<AmenCarsFilterOptions> {
  const where: Prisma.VehicleWhereInput = {
    ...AMEN_CARS_WHERE,
    status: { in: PUBLIC_OCCASION_STATUSES },
  }
  if (brand) where.brand = brand
  if (models?.length === 1) where.model = models[0]
  if (models && models.length > 1) where.model = { in: models }

  const rows = await prisma.vehicle.findMany({
    where,
    select: {
      fuelType: true,
      transmission: true,
      year: true,
      mileage: true,
      technicalInfo: true,
    },
  })

  const fuels = new Set<string>()
  const transmissions = new Set<string>()
  const years = new Set<number>()
  const bodyTypes = new Set<string>()
  const cities = new Set<string>()

  for (const row of rows) {
    if (row.fuelType) fuels.add(row.fuelType)
    if (row.transmission) transmissions.add(row.transmission)
    years.add(row.year)
    const meta = getCarsListingMeta(row.technicalInfo)
    if (meta.bodyType) bodyTypes.add(meta.bodyType)
    if (meta.governorate) cities.add(meta.governorate)
  }

  const { CARS_MAX_KM_PRESETS } = await import("@/lib/amen-cars-ui")
  const maxKmOptions = CARS_MAX_KM_PRESETS.filter((km) =>
    rows.some((row) => (row.mileage ?? 0) <= km),
  )

  return {
    fuelTypes: [...fuels].sort((a, b) => a.localeCompare(b, "fr")),
    transmissions: [...transmissions].sort((a, b) => a.localeCompare(b, "fr")),
    years: [...years].sort((a, b) => b - a),
    bodyTypes: [...bodyTypes].sort((a, b) => a.localeCompare(b, "fr")),
    cities: [...cities].sort((a, b) => a.localeCompare(b, "fr")),
    maxKmOptions,
  }
}
