import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { normalizeVehicleKey } from "@/lib/vehicle-model-key"

export type VehicleCatalogOptions = {
  brands: string[]
  /** Modèles connus par marque (clé en minuscules), pour guider la saisie admin. */
  modelsByBrand: Record<string, string[]>
  /** Modèles disposant d'au moins une version active, au format "Marque Modèle". */
  modelsWithVersions: string[]
}

/**
 * Marques/modèles = catalogue admin + véhicules + versions actifs.
 */
export async function getVehicleCatalogOptions(): Promise<VehicleCatalogOptions> {
  const [vehicles, versions, catalogBrands] = await Promise.all([
    prisma.vehicle.findMany({
      select: { brand: true, model: true },
      where: { businessUnit: BusinessUnit.TRADING },
    }),
    prisma.vehicleVersion.findMany({
      select: { brand: true, model: true },
      where: { isActive: true },
    }),
    prisma.vehicleBrand.findMany({
      where: { isActive: true },
      include: {
        models: {
          where: { isActive: true },
          select: { name: true },
        },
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
    if (brand.models.length === 0) {
      addPair(brand.name)
    }
    for (const model of brand.models) {
      addPair(brand.name, model.name)
    }
  }

  for (const row of [...vehicles, ...versions]) {
    addPair(row.brand, row.model)
  }

  const modelsByBrand: Record<string, string[]> = {}
  for (const [brandKey, models] of modelLabels) {
    modelsByBrand[brandKey] = [...models.values()].sort((a, b) => a.localeCompare(b))
  }

  const modelsWithVersions = [
    ...new Set(
      versions.map((v) => `${normalizeVehicleKey(v.brand)} ${normalizeVehicleKey(v.model)}`.trim()),
    ),
  ].sort((a, b) => a.localeCompare(b))

  return {
    brands: [...brandLabels.values()].sort((a, b) => a.localeCompare(b)),
    modelsByBrand,
    modelsWithVersions,
  }
}
