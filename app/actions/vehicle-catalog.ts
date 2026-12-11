"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import { normalizeVehicleKey, vehicleKeyEquals } from "@/lib/vehicle-model-key"
import { importVehicleCatalogFromExisting } from "@/lib/vehicle-catalog-sync"
import { revalidatePath } from "next/cache"
import { BusinessUnit } from "@prisma/client"

function revalidateCatalog() {
  revalidatePath("/admin/trading/vehicles/brands")
  revalidatePath("/admin/trading/vehicles")
  revalidatePath("/admin/trading/vehicles/new")
  revalidatePath("/admin/trading/vehicles/versions")
  revalidatePath("/admin/cars")
  revalidatePath("/admin/cars/brands")
  revalidatePath("/admin/cars/new")
}

async function assertCatalogRead(userId: string) {
  const keys = await getUserPermissionKeys(userId)
  if (keys.includes("trading:vehicles:read") || keys.includes("amen:vehicles:read")) return
  throw new Error("FORBIDDEN")
}

async function assertCatalogCreate(userId: string) {
  const keys = await getUserPermissionKeys(userId)
  if (keys.includes("trading:vehicles:create") || keys.includes("amen:vehicles:create")) return
  throw new Error("FORBIDDEN")
}

async function assertCatalogUpdate(userId: string) {
  const keys = await getUserPermissionKeys(userId)
  if (keys.includes("trading:vehicles:update") || keys.includes("amen:vehicles:update")) return
  throw new Error("FORBIDDEN")
}

async function assertCatalogDelete(userId: string) {
  const keys = await getUserPermissionKeys(userId)
  if (keys.includes("trading:vehicles:delete") || keys.includes("amen:vehicles:delete")) return
  throw new Error("FORBIDDEN")
}

/**
 * Importe dans le catalogue les marques/modèles déjà présents
 * sur les véhicules et versions (sans doublons).
 */
export async function syncVehicleCatalogFromExisting() {
  const user = await getSessionUser()
  await assertCatalogRead(user.id)

  const result = await importVehicleCatalogFromExisting()
  revalidateCatalog()
  return result
}

export async function getVehicleBrandCatalog() {
  const user = await getSessionUser()
  await assertCatalogRead(user.id)
  const brands = await prisma.vehicleBrand.findMany({
    include: {
      models: { orderBy: { name: "asc" } },
      _count: { select: { models: true } },
    },
    orderBy: { name: "asc" },
  })

  // Compteurs d'usage (véhicules + versions) pour info admin
  const [vehicles, versions] = await Promise.all([
    prisma.vehicle.findMany({
      select: { brand: true, model: true },
      where: { businessUnit: BusinessUnit.TRADING },
    }),
    prisma.vehicleVersion.findMany({
      select: { brand: true, model: true },
    }),
  ])

  const usage = new Map<string, { vehicles: number; versions: number }>()
  const bump = (brand: string, model: string, kind: "vehicles" | "versions") => {
    const key = `${normalizeVehicleKey(brand).toLowerCase()}::${normalizeVehicleKey(model).toLowerCase()}`
    const current = usage.get(key) || { vehicles: 0, versions: 0 }
    current[kind]++
    usage.set(key, current)
  }
  for (const v of vehicles) bump(v.brand, v.model, "vehicles")
  for (const v of versions) bump(v.brand, v.model, "versions")

  return brands.map((brand) => ({
    id: brand.id,
    name: brand.name,
    isActive: brand.isActive,
    models: brand.models.map((model) => {
      const key = `${normalizeVehicleKey(brand.name).toLowerCase()}::${normalizeVehicleKey(model.name).toLowerCase()}`
      const counts = usage.get(key) || { vehicles: 0, versions: 0 }
      return {
        id: model.id,
        name: model.name,
        isActive: model.isActive,
        vehicleCount: counts.vehicles,
        versionCount: counts.versions,
      }
    }),
  }))
}

export async function ensureBrandInCatalog(name: string) {
  const user = await getSessionUser()
  await assertCatalogCreate(user.id)

  const normalized = normalizeVehicleKey(name)
  if (!normalized) {
    return { success: false as const, error: "Le nom de la marque est obligatoire" }
  }

  const existing = await prisma.vehicleBrand.findMany({ select: { id: true, name: true } })
  const found = existing.find((b) => vehicleKeyEquals(b.name, normalized))
  if (found) {
    return { success: true as const, data: found, created: false }
  }

  const brand = await prisma.vehicleBrand.create({ data: { name: normalized } })
  revalidateCatalog()
  return { success: true as const, data: { id: brand.id, name: brand.name }, created: true }
}

export async function ensureModelInCatalog(brandName: string, modelName: string) {
  const user = await getSessionUser()
  await assertCatalogCreate(user.id)

  const brandResult = await ensureBrandInCatalog(brandName)
  if (!brandResult.success || !brandResult.data) {
    return { success: false as const, error: brandResult.error || "Marque invalide" }
  }

  const normalized = normalizeVehicleKey(modelName)
  if (!normalized) {
    return { success: false as const, error: "Le nom du modèle est obligatoire" }
  }

  const existing = await prisma.vehicleModel.findMany({
    where: { brandId: brandResult.data.id },
    select: { id: true, name: true },
  })
  const found = existing.find((m) => vehicleKeyEquals(m.name, normalized))
  if (found) {
    return {
      success: true as const,
      data: { brand: brandResult.data, model: found },
      created: false,
    }
  }

  const model = await prisma.vehicleModel.create({
    data: { brandId: brandResult.data.id, name: normalized },
  })
  revalidateCatalog()
  return {
    success: true as const,
    data: {
      brand: brandResult.data,
      model: { id: model.id, name: model.name },
    },
    created: true,
  }
}

export async function createVehicleBrand(name: string) {
  const user = await getSessionUser()
  await assertCatalogCreate(user.id)

  const normalized = normalizeVehicleKey(name)
  if (!normalized) {
    return { success: false, error: "Le nom de la marque est obligatoire" }
  }

  const existing = await prisma.vehicleBrand.findMany({ select: { id: true, name: true } })
  if (existing.some((b) => vehicleKeyEquals(b.name, normalized))) {
    return { success: false, error: "Cette marque existe déjà" }
  }

  const brand = await prisma.vehicleBrand.create({ data: { name: normalized } })
  revalidateCatalog()
  return { success: true, data: brand }
}

export async function createVehicleModel(brandId: string, name: string) {
  const user = await getSessionUser()
  await assertCatalogCreate(user.id)

  const normalized = normalizeVehicleKey(name)
  if (!normalized) {
    return { success: false, error: "Le nom du modèle est obligatoire" }
  }

  const brand = await prisma.vehicleBrand.findUnique({ where: { id: brandId } })
  if (!brand) {
    return { success: false, error: "Marque introuvable" }
  }

  const existing = await prisma.vehicleModel.findMany({
    where: { brandId },
    select: { name: true },
  })
  if (existing.some((m) => vehicleKeyEquals(m.name, normalized))) {
    return { success: false, error: "Ce modèle existe déjà pour cette marque" }
  }

  const model = await prisma.vehicleModel.create({
    data: { brandId, name: normalized },
  })
  revalidateCatalog()
  return { success: true, data: model }
}

export async function renameVehicleBrand(id: string, newName: string) {
  const user = await getSessionUser()
  await assertCatalogUpdate(user.id)

  const normalized = normalizeVehicleKey(newName)
  if (!normalized) {
    return { success: false, error: "Le nom de la marque est obligatoire" }
  }

  const brand = await prisma.vehicleBrand.findUnique({ where: { id } })
  if (!brand) return { success: false, error: "Marque introuvable" }

  const others = await prisma.vehicleBrand.findMany({
    where: { id: { not: id } },
    select: { name: true },
  })
  if (others.some((b) => vehicleKeyEquals(b.name, normalized))) {
    return { success: false, error: "Une autre marque porte déjà ce nom" }
  }

  const oldName = brand.name

  await prisma.$transaction([
    prisma.vehicleBrand.update({ where: { id }, data: { name: normalized } }),
    prisma.vehicle.updateMany({
      where: { brand: oldName, businessUnit: BusinessUnit.TRADING },
      data: { brand: normalized },
    }),
    prisma.vehicleVersion.updateMany({
      where: { brand: oldName },
      data: { brand: normalized },
    }),
  ])

  // Aussi les variantes de casse éventuelles
  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    select: { id: true, brand: true },
  })
  for (const v of vehicles) {
    if (vehicleKeyEquals(v.brand, oldName) && v.brand !== normalized) {
      await prisma.vehicle.update({ where: { id: v.id }, data: { brand: normalized } })
    }
  }
  const versionRows = await prisma.vehicleVersion.findMany({ select: { id: true, brand: true } })
  for (const v of versionRows) {
    if (vehicleKeyEquals(v.brand, oldName) && v.brand !== normalized) {
      await prisma.vehicleVersion.update({ where: { id: v.id }, data: { brand: normalized } })
    }
  }

  revalidateCatalog()
  return { success: true }
}

export async function renameVehicleModel(id: string, newName: string) {
  const user = await getSessionUser()
  await assertCatalogUpdate(user.id)

  const normalized = normalizeVehicleKey(newName)
  if (!normalized) {
    return { success: false, error: "Le nom du modèle est obligatoire" }
  }

  const model = await prisma.vehicleModel.findUnique({
    where: { id },
    include: { brand: true },
  })
  if (!model) return { success: false, error: "Modèle introuvable" }

  const siblings = await prisma.vehicleModel.findMany({
    where: { brandId: model.brandId, id: { not: id } },
    select: { name: true },
  })
  if (siblings.some((m) => vehicleKeyEquals(m.name, normalized))) {
    return { success: false, error: "Ce modèle existe déjà pour cette marque" }
  }

  const oldName = model.name
  const brandName = model.brand.name

  await prisma.vehicleModel.update({ where: { id }, data: { name: normalized } })

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    select: { id: true, brand: true, model: true },
  })
  for (const v of vehicles) {
    if (vehicleKeyEquals(v.brand, brandName) && vehicleKeyEquals(v.model, oldName)) {
      await prisma.vehicle.update({ where: { id: v.id }, data: { model: normalized } })
    }
  }

  const versions = await prisma.vehicleVersion.findMany({
    select: { id: true, brand: true, model: true },
  })
  for (const v of versions) {
    if (vehicleKeyEquals(v.brand, brandName) && vehicleKeyEquals(v.model, oldName)) {
      await prisma.vehicleVersion.update({ where: { id: v.id }, data: { model: normalized } })
    }
  }

  revalidateCatalog()
  return { success: true }
}

export async function deleteVehicleBrand(id: string) {
  const user = await getSessionUser()
  await assertCatalogDelete(user.id)

  const brand = await prisma.vehicleBrand.findUnique({
    where: { id },
  })
  if (!brand) return { success: false, error: "Marque introuvable" }

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    select: { brand: true },
  })
  const versions = await prisma.vehicleVersion.findMany({ select: { brand: true } })
  const used =
    vehicles.some((v) => vehicleKeyEquals(v.brand, brand.name)) ||
    versions.some((v) => vehicleKeyEquals(v.brand, brand.name))

  if (used) {
    return {
      success: false,
      error:
        "Impossible de supprimer : des véhicules ou versions utilisent encore cette marque. Renommez-la plutôt.",
    }
  }

  await prisma.vehicleBrand.delete({ where: { id } })
  revalidateCatalog()
  return { success: true }
}

export async function deleteVehicleModel(id: string) {
  const user = await getSessionUser()
  await assertCatalogDelete(user.id)

  const model = await prisma.vehicleModel.findUnique({
    where: { id },
    include: { brand: true },
  })
  if (!model) return { success: false, error: "Modèle introuvable" }

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    select: { brand: true, model: true },
  })
  const versions = await prisma.vehicleVersion.findMany({
    select: { brand: true, model: true },
  })
  const used =
    vehicles.some(
      (v) =>
        vehicleKeyEquals(v.brand, model.brand.name) && vehicleKeyEquals(v.model, model.name)
    ) ||
    versions.some(
      (v) =>
        vehicleKeyEquals(v.brand, model.brand.name) && vehicleKeyEquals(v.model, model.name)
    )

  if (used) {
    return {
      success: false,
      error:
        "Impossible de supprimer : des véhicules ou versions utilisent encore ce modèle.",
    }
  }

  await prisma.vehicleModel.delete({ where: { id } })
  revalidateCatalog()
  return { success: true }
}
