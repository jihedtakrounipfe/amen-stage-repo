import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { normalizeVehicleKey } from "@/lib/vehicle-model-key"

export type AmenCarsCatalogOptions = {
  brands: string[]
  modelsByBrand: Record<string, string[]>
}

/** Marques / modèles pour l’admin Amen Cars (catalogue partagé + stock AMEN occasion). */
export async function getAmenCarsCatalogOptions(): Promise<AmenCarsCatalogOptions> {
  const [vehicles, catalogBrands] = await Promise.all([
    prisma.vehicle.findMany({
      select: { brand: true, model: true },
      where: {
        businessUnit: BusinessUnit.AMEN,
        condition: "occasion",
        channel: "PUBLIC",
      },
    }),
    prisma.vehicleBrand.findMany({
      where: { isActive: true },
      include: {
        models: { where: { isActive: true }, select: { name: true } },
      },
    }),
  ])

  const brandLabels = new Map<string, string>()
  const modelLabels = new Map<string, Map<string, string>>()

  const addPair = (brandRaw: string, modelRaw?: string | null) => {
    const brand = normalizeVehicleKey(brandRaw)
    if (!brand) return
    const brandKey = brand.toLowerCase()
    if (!brandLabels.has(brandKey)) brandLabels.set(brandKey, brand)

    const model = normalizeVehicleKey(modelRaw)
    if (!model) return
    if (!modelLabels.has(brandKey)) modelLabels.set(brandKey, new Map())
    const models = modelLabels.get(brandKey)!
    const modelKey = model.toLowerCase()
    if (!models.has(modelKey)) models.set(modelKey, model)
  }

  for (const brand of catalogBrands) {
    if (brand.models.length === 0) addPair(brand.name)
    for (const model of brand.models) addPair(brand.name, model.name)
  }

  for (const row of vehicles) addPair(row.brand, row.model)

  const modelsByBrand: Record<string, string[]> = {}
  for (const [brandKey, models] of modelLabels) {
    modelsByBrand[brandKey] = [...models.values()].sort((a, b) => a.localeCompare(b, "fr"))
  }

  return {
    brands: [...brandLabels.values()].sort((a, b) => a.localeCompare(b, "fr")),
    modelsByBrand,
  }
}
