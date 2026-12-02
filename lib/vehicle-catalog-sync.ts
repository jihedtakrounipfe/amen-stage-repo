import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { normalizeVehicleKey, vehicleKeyEquals } from "@/lib/vehicle-model-key"

/**
 * Importe marques/modèles depuis véhicules + versions vers le catalogue.
 * Sans revalidatePath — sûr pendant le rendu d'une page.
 */
export async function importVehicleCatalogFromExisting() {
  const [vehicles, versions] = await Promise.all([
    prisma.vehicle.findMany({
      select: { brand: true, model: true },
      where: { businessUnit: BusinessUnit.TRADING },
    }),
    prisma.vehicleVersion.findMany({
      select: { brand: true, model: true },
    }),
  ])

  const pairs = new Map<string, { brand: string; model: string }>()
  for (const row of [...vehicles, ...versions]) {
    const brand = normalizeVehicleKey(row.brand)
    const model = normalizeVehicleKey(row.model)
    if (!brand) continue
    if (!model) {
      const brandOnlyKey = `${brand.toLowerCase()}::`
      if (!pairs.has(brandOnlyKey)) pairs.set(brandOnlyKey, { brand, model: "" })
      continue
    }
    const key = `${brand.toLowerCase()}::${model.toLowerCase()}`
    if (!pairs.has(key)) pairs.set(key, { brand, model })
  }

  let brandsCreated = 0
  let modelsCreated = 0
  const brandCache = new Map<string, { id: string; name: string }>()
  for (const b of await prisma.vehicleBrand.findMany({ select: { id: true, name: true } })) {
    brandCache.set(b.name.toLowerCase(), b)
  }

  const modelsByBrandId = new Map<string, { id: string; name: string }[]>()
  for (const m of await prisma.vehicleModel.findMany({
    select: { id: true, name: true, brandId: true },
  })) {
    const list = modelsByBrandId.get(m.brandId) || []
    list.push({ id: m.id, name: m.name })
    modelsByBrandId.set(m.brandId, list)
  }

  for (const { brand, model } of pairs.values()) {
    const brandKey = brand.toLowerCase()
    let brandRow = brandCache.get(brandKey) || null
    if (!brandRow) {
      const created = await prisma.vehicleBrand.create({ data: { name: brand } })
      brandRow = { id: created.id, name: created.name }
      brandCache.set(brandKey, brandRow)
      modelsByBrandId.set(brandRow.id, [])
      brandsCreated++
    }

    if (!model) continue

    const existingModels = modelsByBrandId.get(brandRow.id) || []
    if (!existingModels.some((m) => vehicleKeyEquals(m.name, model))) {
      const created = await prisma.vehicleModel.create({
        data: { brandId: brandRow.id, name: model },
      })
      existingModels.push({ id: created.id, name: created.name })
      modelsByBrandId.set(brandRow.id, existingModels)
      modelsCreated++
    }
  }

  return { success: true as const, brandsCreated, modelsCreated }
}
