"use server"

import { revalidatePath } from "next/cache"
import { BusinessUnit, VehicleChannel, VehicleStatus } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getSessionUser, requirePermission } from "@/lib/rbac"
import { normalizeVehicleKey } from "@/lib/vehicle-model-key"
import { normalizeVehicleStatusForCondition } from "@/lib/vehicle-status"
import { parseMediaItems, setVehicleShowPrices } from "@/lib/vehicle-helpers"
import { buildCarsTechnicalInfo } from "@/lib/amen-cars-meta"
import { translateFrToEnAr } from "@/app/actions/ai-translate"

const AMEN_CARS_FILTER = {
  businessUnit: BusinessUnit.AMEN,
  condition: "occasion",
  channel: VehicleChannel.PUBLIC,
} as const

function revalidateCars(id?: string) {
  revalidatePath("/cars")
  revalidatePath("/cars/vehicules")
  revalidatePath("/admin/cars")
  if (id) {
    revalidatePath(`/cars/vehicules/${id}`)
    revalidatePath(`/admin/cars/${id}`)
  }
}

export async function listAmenCarsAdmin() {
  await requirePermission("amen:vehicles:read")
  return prisma.vehicle.findMany({
    where: AMEN_CARS_FILTER,
    orderBy: { createdAt: "desc" },
    take: 500,
  })
}

export async function getAmenCarsAdminVehicle(id: string) {
  await requirePermission("amen:vehicles:read")
  return prisma.vehicle.findFirst({
    where: { id, ...AMEN_CARS_FILTER },
  })
}

export async function createAmenCarsVehicle(formData: FormData) {
  await requirePermission("amen:vehicles:create")
  const created = await prisma.vehicle.create({
    data: parseCarsForm(formData),
  })
  if (formData.get("showPricesField") === "1") {
    await setVehicleShowPrices(
      created.id,
      formData.get("showPrices") === "true",
    )
  }
  revalidateCars(created.id)
  return { success: true as const, id: created.id }
}

export async function updateAmenCarsVehicle(id: string, formData: FormData) {
  await requirePermission("amen:vehicles:update")
  const existing = await prisma.vehicle.findFirst({ where: { id, ...AMEN_CARS_FILTER } })
  if (!existing) return { error: "NOT_FOUND" as const }

  await prisma.vehicle.update({
    where: { id },
    data: parseCarsForm(formData, existing.technicalInfo, existing.images),
  })

  if (formData.get("showPricesField") === "1") {
    await setVehicleShowPrices(id, formData.get("showPrices") === "true")
  }

  revalidateCars(id)
  return { success: true as const }
}

export async function deleteAmenCarsVehicle(id: string) {
  await requirePermission("amen:vehicles:delete")
  const existing = await prisma.vehicle.findFirst({ where: { id, ...AMEN_CARS_FILTER } })
  if (!existing) return { error: "NOT_FOUND" as const }
  await prisma.vehicle.delete({ where: { id } })
  revalidateCars(id)
  return { success: true as const }
}

export async function translateAmenCarsDescription(formData: FormData) {
  const id = String(formData.get("vehicleId") || "").trim()
  await requirePermission("amen:vehicles:update")
  const fr = String(formData.get("description_fr") || "").trim()
  if (!fr) return { error: "EMPTY" as const }

  const t = await translateFrToEnAr({
    businessUnit: BusinessUnit.AMEN,
    module: "vehicles",
    frText: fr,
  })
  if (!t.success) return { error: "TRANSLATE" as const }

  if (id) {
    await prisma.vehicle.update({
      where: { id },
      data: { description: { fr, en: t.en, ar: t.ar } as object },
    })
    revalidateCars(id)
  }

  return { success: true as const, en: t.en, ar: t.ar }
}

export async function setAllAmenCarsShowPrices(showPrices: boolean) {
  await getSessionUser()
  await requirePermission("amen:vehicles:update")

  const result = await prisma.vehicle.updateMany({
    where: AMEN_CARS_FILTER,
    data: { showPrices },
  })

  revalidatePath("/cars")
  revalidatePath("/cars/vehicules")
  revalidatePath("/admin/cars")

  return { success: true as const, count: result.count, showPrices }
}

function parseCarsForm(
  formData: FormData,
  previousTechnicalInfo?: unknown,
  previousImages?: unknown,
) {
  const brand = normalizeVehicleKey(String(formData.get("brand") || ""))
  const model = normalizeVehicleKey(String(formData.get("model") || ""))
  const registrationYear = formData.get("registrationYear")
    ? Number(formData.get("registrationYear"))
    : undefined
  const year =
    registrationYear && Number.isFinite(registrationYear)
      ? registrationYear
      : Number(formData.get("year") || new Date().getFullYear())
  const price = Number(formData.get("price") || 0)
  const mileage = Number(formData.get("mileage") || 0)
  const fuelType = String(formData.get("fuelType") || "").trim() || null
  const transmission = String(formData.get("transmission") || "").trim() || null
  const color = String(formData.get("color") || "").trim() || null
  const channel = String(formData.get("channel") || "PUBLIC") as VehicleChannel
  const status = normalizeVehicleStatusForCondition(
    String(formData.get("status") || "AVAILABLE"),
    "occasion",
  ) as VehicleStatus
  const showPrices =
    formData.get("showPricesField") === "1"
      ? formData.get("showPrices") === "true"
      : true

  const descriptionFr = String(formData.get("description_fr") || "").trim()
  const descriptionEn = String(formData.get("description_en") || "").trim()
  const descriptionAr = String(formData.get("description_ar") || "").trim()

  const mediaStr = formData.get("media") as string | null
  let images = parseMediaItems(previousImages)
  if (mediaStr) {
    try {
      images = parseMediaItems(JSON.parse(mediaStr))
    } catch {
      images = parseMediaItems(previousImages)
    }
  }

  const governorate = String(formData.get("governorate") || "").trim() || null
  const bodyType = String(formData.get("bodyType") || "").trim() || null
  let technicalInfo: Record<string, unknown> = buildCarsTechnicalInfo(
    previousTechnicalInfo,
    governorate,
    bodyType,
  ) as Record<string, unknown>

  const technicalInfoStr = formData.get("technicalInfo") as string | null
  if (technicalInfoStr) {
    try {
      const parsed = JSON.parse(technicalInfoStr)
      technicalInfo = buildCarsTechnicalInfo(parsed, governorate, bodyType) as Record<string, unknown>
      if (registrationYear && Number.isFinite(registrationYear)) {
        const general =
          technicalInfo.general && typeof technicalInfo.general === "object"
            ? { ...(technicalInfo.general as Record<string, unknown>) }
            : {}
        general.registrationYear = registrationYear
        technicalInfo.general = general
      }
    } catch {
      // garde merge governorate / bodyType
    }
  }

  return {
    businessUnit: BusinessUnit.AMEN,
    channel,
    condition: "occasion",
    currency: "TND",
    brand,
    model,
    year,
    price,
    mileage: Number.isFinite(mileage) ? mileage : 0,
    fuelType,
    transmission,
    color,
    status,
    showPrices,
    description: {
      fr: descriptionFr,
      en: descriptionEn || descriptionFr,
      ar: descriptionAr || descriptionFr,
    },
    images: images as object,
    technicalInfo: technicalInfo as object,
  }
}
