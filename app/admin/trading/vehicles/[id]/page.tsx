import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission, requirePermission } from "@/lib/rbac"
import { BusinessUnit, VehicleChannel, VehicleStatus } from "@prisma/client"
import { translateFrToEnAr } from "@/app/actions/ai-translate"
import { ExportVehicleSpecsButton } from "@/app/admin/_components/ExportVehicleSpecsButton"
import { TranslateFieldButton } from "@/app/admin/_components/TranslateFieldButton"
import { TranslateAllButton } from "@/app/admin/_components/TranslateAllButton"
import { DeleteVehicleDialog } from "@/app/admin/_components/DeleteVehicleDialog"
import { Car, ArrowLeft, Trash2 } from "lucide-react"
import Link from "next/link"
import { VehicleMediaManager } from "../_components/VehicleMediaManager"
import { VehicleVersionMediaSection } from "../_components/VehicleVersionMediaSection"
import { VehiclePricingManager } from "../_components/VehiclePricingManager"
import { VehicleTechnicalSpecsForm } from "../_components/VehicleTechnicalSpecsForm"
import { VehicleFormWithVersion } from "../_components/VehicleFormWithVersion"
import { ConditionalVehicleForm } from "../_components/ConditionalVehicleForm"
import { SubmitButton } from "../../_components/SubmitButton"
import { PricingInfo, parseMediaItems, TechnicalInfo, getVersionsByModel, getVehicleShowPrices, setVehicleShowPrices } from "@/lib/vehicle-helpers"
import { normalizeVehicleKey } from "@/lib/vehicle-model-key"
import { getVehicleCatalogOptions } from "@/lib/vehicle-catalog-options"
import { normalizeVehicleStatusForCondition } from "@/lib/vehicle-status"
import { BrandModelFields } from "../_components/BrandModelFields"
import { YearField } from "../_components/YearField"

export default async function TradingVehicleEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:vehicles:read")
  const { id } = await params

  const vehicle = await prisma.vehicle.findUnique({ 
    where: { id },
    include: { versionRef: true }
  })
  if (!vehicle || vehicle.businessUnit !== BusinessUnit.TRADING) notFound()

  const initialShowPrices = await getVehicleShowPrices(id)

  const { brands, modelsByBrand } = await getVehicleCatalogOptions()

  // Générer les années de 2000 à l'année actuelle + 1
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1999 + 2 }, (_, i) => currentYear + 1 - i)

  const description = (vehicle.description as any) || {}
  // Parser les médias
  const media = parseMediaItems(vehicle.images)
  // Parser pricingInfo et technicalInfo
  const pricingInfo = (vehicle.pricingInfo as any) as Partial<PricingInfo> | undefined
  const technicalInfo = (vehicle.technicalInfo as any) as Partial<TechnicalInfo> | undefined

  const modelVersions =
    vehicle.condition === "neuf"
      ? await getVersionsByModel(vehicle.brand, vehicle.model, null)
      : []

  async function save(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const brand = normalizeVehicleKey(String(formData.get("brand") || ""))
    const model = normalizeVehicleKey(String(formData.get("model") || ""))
    const condition = vehicle.condition === "occasion" ? "occasion" : "neuf"
    const registrationYear = formData.get("registrationYear") ? Number(formData.get("registrationYear")) : undefined
    const year =
      registrationYear && Number.isFinite(registrationYear)
        ? registrationYear
        : vehicle.year
    const currency = "USD" // Toujours USD pour les véhicules
    const mileage = condition === "occasion" ? Number(formData.get("mileage")) : 0
    const channel = String(formData.get("channel") || vehicle.channel) as VehicleChannel
    const status = normalizeVehicleStatusForCondition(
      String(formData.get("status") || vehicle.status),
      condition
    ) as VehicleStatus

    if (condition === "occasion" && (!Number.isInteger(mileage) || mileage < 0)) {
      throw new Error("Le kilométrage est obligatoire pour un véhicule d’occasion.")
    }

    const description_fr = String(formData.get("description_fr") || "").trim()
    const description_en = String(formData.get("description_en") || "").trim()
    const description_ar = String(formData.get("description_ar") || "").trim()

    // Parser pricingInfo, media et technicalInfo depuis FormData
    const pricingInfoStr = formData.get("pricingInfo") as string | null
    const mediaStr = formData.get("media") as string | null
    const technicalInfoStr = formData.get("technicalInfo") as string | null
    const versionIdRaw = String(formData.get("versionId") || "").trim()

    let versionId: string | null = null
    let versionName: string | null = null
    if (condition === "neuf" && versionIdRaw) {
      const linkedVersion = await prisma.vehicleVersion.findUnique({
        where: { id: versionIdRaw },
        select: { id: true, version: true },
      })
      if (linkedVersion) {
        versionId = linkedVersion.id
        versionName = linkedVersion.version
      }
    }

    // Prix catalogue : FOB prioritaire, sinon CIF, sinon price existant
    let finalPrice = vehicle.price
    if (pricingInfoStr) {
      try {
        const pricingInfo = JSON.parse(pricingInfoStr)
        if (pricingInfo.fobPrice && pricingInfo.fobPrice > 0) {
          finalPrice = pricingInfo.fobPrice
        } else if (pricingInfo.cifPrice && pricingInfo.cifPrice > 0) {
          finalPrice = pricingInfo.cifPrice
        }
      } catch (e) {
        // Ignorer erreur de parsing
      }
    }

    const parsedMedia = mediaStr ? (JSON.parse(mediaStr) as any) : undefined
    const showPrices =
      formData.get("showPricesField") === "1"
        ? formData.get("showPrices") === "true"
        : true

    await prisma.vehicle.update({
      where: { id },
      data: {
        brand,
        model,
        year,
        version: versionName,
        // Relation (évite le scalar versionId si le client Prisma en mémoire est obsolète)
        ...(versionId
          ? { versionRef: { connect: { id: versionId } } }
          : { versionRef: { disconnect: true } }),
        price: finalPrice,
        currency,
        condition,
        channel,
        status,
        mileage,
        pricingInfo: pricingInfoStr ? (JSON.parse(pricingInfoStr) as any) : undefined,
        images: parsedMedia,
        technicalInfo: technicalInfoStr ? {
          ...(JSON.parse(technicalInfoStr) as any),
          general: {
            ...((JSON.parse(technicalInfoStr) as any)?.general || {}),
            registrationYear: registrationYear,
          },
        } : (registrationYear ? { general: { registrationYear } } : undefined),
        description: description_fr
          ? ({
              fr: description_fr,
              en: description_en || description_fr,
              ar: description_ar || description_fr,
            } as any)
          : undefined,
      },
    })

    // showPrices via SQL : le client Prisma chargé par Next peut être obsolète (EPERM generate).
    await setVehicleShowPrices(id, showPrices)

    // Aligner la version principale sur l'ordre / photos du véhicule
    if (parsedMedia && versionId) {
      await prisma.vehicleVersion.update({
        where: { id: versionId },
        data: { images: parsedMedia },
      })
    }

    const { revalidatePath } = await import("next/cache")
    revalidatePath(`/trading/vehicles/${id}`)
    revalidatePath("/trading/vehicles/neuf")
    revalidatePath("/trading/vehicles/occasion")
  }

  async function translateDesc(formData: FormData) {
    "use server"
    try {
      const fr = String(formData.get("description_fr") || "").trim()
      if (!fr) {
        throw new Error("La description française est vide")
      }

      const t = await translateFrToEnAr({
        businessUnit: BusinessUnit.TRADING,
        module: "vehicles",
        frText: fr,
      })

      if (!t.success) {
        throw new Error("Erreur lors de la traduction de la description")
      }

      await prisma.vehicle.update({
        where: { id },
        data: { description: { fr, en: t.en, ar: t.ar } as any },
      })
    } catch (error: any) {
      console.error("Error in translateDesc:", error)
      throw new Error(error?.message || "Erreur lors de la traduction de la description")
    }
  }

  async function remove() {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:delete")
    await prisma.vehicle.delete({ where: { id } })
    redirect(
      vehicle.condition === "occasion"
        ? "/admin/trading/vehicles/occasion"
        : "/admin/trading/vehicles/neuf"
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href={vehicle.condition === "occasion" ? "/admin/trading/vehicles/occasion" : "/admin/trading/vehicles/neuf"}>
            <button
              type="button"
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 dark:text-slate-300 hover:text-[#2E3A5F] dark:hover:text-[#5A6A8F] hover:bg-[rgba(46,58,95,0.1)] dark:hover:bg-[rgba(62,78,111,0.2)] rounded-lg transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Retour</span>
            </button>
          </Link>
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-700"></div>
          <div className="flex items-center gap-2">
            <Car className="h-5 w-5 text-[#3E4E6F] dark:text-[#5A6A8F]" />
            <div>
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 dark:text-slate-100">{vehicle.brand} {vehicle.model}</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Année: {vehicle.year}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ExportVehicleSpecsButton
            vehicleId={id}
            vehicleData={vehicle}
          />
          <DeleteVehicleDialog
            deleteAction={remove}
            vehicleName={`${vehicle.brand} ${vehicle.model} ${vehicle.year}`}
          />
        </div>
      </div>

      <form id="main-form" action={save} className="space-y-6">
        {/* Informations générales */}
        <div className="border border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations générales</h2>
          </div>
          <div className="p-6">
            <VehicleFormWithVersion
              showVersionSelector={vehicle.condition === "neuf"}
              initialBrand={vehicle.brand}
              initialModel={vehicle.model}
              initialYear={vehicle.year}
              initialVersionId={vehicle.versionId}
              initialTechnicalInfo={technicalInfo}
              initialPricingInfo={pricingInfo}
              initialPrice={vehicle.price}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <BrandModelFields
                  brands={brands}
                  modelsByBrand={modelsByBrand}
                  defaultBrand={vehicle.brand}
                  defaultModel={vehicle.model}
                />
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Année</label>
                  <YearField
                    name="registrationYear"
                    years={years}
                    defaultValue={(technicalInfo?.general as any)?.registrationYear || vehicle.year || ""}
                  />
                </div>
                {vehicle.condition === "occasion" && (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Prix</label>
                  <input
                    name="price"
                    type="number"
                    step="0.01"
                    defaultValue={vehicle.price}
                    placeholder="0.00"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">Prix exact de ce véhicule d’occasion.</p>
                </div>
                )}
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Devise</label>
                  <input
                    name="currency"
                    value="USD"
                    disabled
                    placeholder="USD"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-600 px-4 text-sm text-slate-600 dark:text-slate-400 placeholder:text-slate-400 cursor-not-allowed"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Type de véhicule</label>
                  <input
                  type="hidden"
                  name="condition"
                  value={vehicle.condition === "occasion" ? "occasion" : "neuf"}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                />
                <div className="flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                  {vehicle.condition === "occasion" ? "Occasion" : "Neuf"}
                </div>
              </div>
              {vehicle.condition === "occasion" && (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Kilométrage <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="mileage"
                    type="number"
                    min="0"
                    step="1"
                    required
                    defaultValue={vehicle.mileage ?? ""}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none focus:border-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  />
                </div>
              )}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Canal</label>
                <select
                  name="channel"
                  defaultValue={vehicle.channel}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="OFF_MARKET">Off Market</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Statut</label>
                <select
                  name="status"
                  defaultValue={
                    vehicle.condition === "occasion"
                      ? ["AVAILABLE", "SOLD", "HIDDEN"].includes(vehicle.status)
                        ? vehicle.status
                        : "AVAILABLE"
                      : ["AVAILABLE", "SOLD_OUT", "INCOMING", "HIDDEN"].includes(vehicle.status)
                        ? vehicle.status
                        : "AVAILABLE"
                  }
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                >
                  <option value="AVAILABLE">Disponible</option>
                  {vehicle.condition === "occasion" ? (
                    <>
                      <option value="SOLD">Vendu</option>
                      <option value="HIDDEN">Masqué</option>
                    </>
                  ) : (
                    <>
                      <option value="INCOMING">En arrivage</option>
                      <option value="SOLD_OUT">Indisponible</option>
                      <option value="HIDDEN">Masqué</option>
                    </>
                  )}
                </select>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {vehicle.condition === "occasion"
                    ? "Masqué = invisible sur le site. Vendu = badge côté client."
                    : "Masqué = invisible sur le site. Une version hors stock se masque dans Versions."}
                </p>
                </div>
              </div>
            </VehicleFormWithVersion>
          </div>
        </div>

        {/* Section conditionnelle selon neuf/occasion */}
        <div className="border border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm mt-6">
          <div className="p-6">
            <ConditionalVehicleForm 
              condition={vehicle.condition as 'neuf' | 'occasion' | null}
              initialTechnicalInfo={technicalInfo}
              initialPricingInfo={pricingInfo}
              initialShowPrices={initialShowPrices}
            />
          </div>
        </div>

        {/* Section Images et Vidéos */}
        <div className="border border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm mt-6">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {vehicle.condition === "neuf" ? "Images par version" : "Images et Vidéos"}
            </h2>
          </div>
          <div className="p-6">
            {vehicle.condition === "neuf" ? (
              <VehicleVersionMediaSection
                vehicleId={id}
                versions={modelVersions.map((v) => ({
                  id: v.id,
                  version: v.version,
                  images: v.images,
                }))}
                defaultVersionId={vehicle.versionId}
                brand={vehicle.brand}
                model={vehicle.model}
              />
            ) : (
              <VehicleMediaManager vehicleId={id} currentMedia={media} />
            )}
          </div>
        </div>

        {/* Description multilingue */}
        <div className="border border-slate-200 dark:border-slate-700 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Description multilingue</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Strictement technique — pas de prix, FOB/CIF ni estimations financières.
            </p>
          </div>
          <div className="p-6 space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                  Français
                </label>
                <div className="flex gap-2">
                  <textarea
                    name="description_fr"
                    id="description_fr"
                    defaultValue={description.fr || ""}
                    placeholder="Description en français..."
                    rows={6}
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                  <div className="flex items-start pt-2">
                    <TranslateFieldButton fieldName="description_fr" translateAction={translateDesc} fieldLabel="description" />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                  English
                </label>
                <textarea
                  name="description_en"
                  defaultValue={description.en || ""}
                  placeholder="Description in English..."
                  rows={6}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                  العربية
                </label>
                <textarea
                  name="description_ar"
                  defaultValue={description.ar || ""}
                  placeholder="الوصف بالعربية..."
                  rows={6}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-200 dark:border-slate-700">
              <TranslateAllButton translateAction={translateDesc} />
              <SubmitButton />
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}



