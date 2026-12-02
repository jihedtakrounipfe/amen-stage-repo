import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit, VehicleChannel, VehicleStatus } from "@prisma/client"
import { VehicleMediaManager } from "../_components/VehicleMediaManager"
import { VehiclePricingManager } from "../_components/VehiclePricingManager"
import { VehicleTechnicalSpecsForm } from "../_components/VehicleTechnicalSpecsForm"
import { VehicleFormWithVersion } from "../_components/VehicleFormWithVersion"
import { normalizeVehicleKey } from "@/lib/vehicle-model-key"
import { getVehicleCatalogOptions } from "@/lib/vehicle-catalog-options"
import { normalizeVehicleStatusForCondition } from "@/lib/vehicle-status"
import { BrandModelFields } from "../_components/BrandModelFields"
import { YearField } from "../_components/YearField"
import { ArrowLeft, CarFront, Gauge } from "lucide-react"
import { setVehicleShowPrices } from "@/lib/vehicle-helpers"

export default async function TradingVehicleNewPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>
}) {
  const { type } = await searchParams
  const vehicleType = type === "occasion" ? "occasion" : type === "neuf" ? "neuf" : null

  if (!vehicleType) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            Ajouter un véhicule
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Choisissez le formulaire adapté au véhicule.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Link
            href="/admin/trading/vehicles/new?type=neuf"
            className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#3E4E6F] hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
          >
            <CarFront className="mb-4 h-9 w-9 text-[#3E4E6F] dark:text-[#8A9AC0]" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Véhicule neuf</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Modèle catalogue à 0 km, avec plusieurs versions, fiches techniques et galeries.
            </p>
          </Link>
          <Link
            href="/admin/trading/vehicles/new?type=occasion"
            className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-amber-500 hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
          >
            <Gauge className="mb-4 h-9 w-9 text-amber-600" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Véhicule d’occasion</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Exemplaire précis avec marque, modèle, kilométrage, prix et fiche technique.
            </p>
          </Link>
        </div>
      </div>
    )
  }

  const { brands, modelsByBrand } = await getVehicleCatalogOptions()

  // Générer les années de 2000 à l'année actuelle + 1
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1999 + 2 }, (_, i) => currentYear + 1 - i)
  async function create(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:create")

    const brand = normalizeVehicleKey(String(formData.get("brand") || ""))
    const model = normalizeVehicleKey(String(formData.get("model") || ""))
    const registrationYear = formData.get("registrationYear") ? Number(formData.get("registrationYear")) : undefined
    // L'année véhicule suit l'année saisie, sinon l'année courante (plus d'année modèle séparée)
    const year = registrationYear && Number.isFinite(registrationYear)
      ? registrationYear
      : new Date().getFullYear()
    const price = Number(formData.get("price") || 0)
    const currency = "USD" // Toujours USD pour les véhicules
    const mileage = vehicleType === "occasion"
      ? Number(formData.get("mileage"))
      : 0
    const channel = String(formData.get("channel") || "PUBLIC") as VehicleChannel
    const status = normalizeVehicleStatusForCondition(
      String(formData.get("status") || "AVAILABLE"),
      vehicleType
    ) as VehicleStatus

    if (vehicleType === "occasion" && (!Number.isInteger(mileage) || mileage < 0)) {
      throw new Error("Le kilométrage est obligatoire pour un véhicule d’occasion.")
    }

    const description_fr = String(formData.get("description_fr") || "").trim()
    const description_en = String(formData.get("description_en") || "").trim()
    const description_ar = String(formData.get("description_ar") || "").trim()

    // Parser pricingInfo, media et technicalInfo depuis FormData
    // Ces données sont gérées par les actions serveur dans vehicle.ts
    const pricingInfoStr = formData.get("pricingInfo") as string | null
    const mediaStr = formData.get("media") as string | null
    const technicalInfoStr = formData.get("technicalInfo") as string | null
    const versionIdRaw = String(formData.get("versionId") || "").trim()

    let versionId: string | null = null
    let versionName: string | null = null
    if (versionIdRaw) {
      const linkedVersion = await prisma.vehicleVersion.findUnique({
        where: { id: versionIdRaw },
        select: { id: true, version: true },
      })
      if (linkedVersion) {
        versionId = linkedVersion.id
        versionName = linkedVersion.version
      }
    }

    // Prix catalogue : FOB prioritaire, sinon CIF, sinon price saisi
    let finalPrice = price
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

    const created = await prisma.vehicle.create({
      data: {
        businessUnit: BusinessUnit.TRADING,
        channel,
        status,
        brand,
        model,
        year,
        version: versionName,
        ...(versionId ? { versionRef: { connect: { id: versionId } } } : {}),
        price: finalPrice,
        currency,
        condition: vehicleType,
        mileage,
        pricingInfo: pricingInfoStr ? (JSON.parse(pricingInfoStr) as any) : undefined,
        images: mediaStr ? (JSON.parse(mediaStr) as any) : undefined,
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

    const showPrices =
      formData.get("showPricesField") === "1"
        ? formData.get("showPrices") === "true"
        : true
    await setVehicleShowPrices(created.id, showPrices)

    redirect(`/admin/trading/vehicles/${created.id}`)
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={
            vehicleType === "occasion"
              ? "/admin/trading/vehicles/occasion"
              : "/admin/trading/vehicles/neuf"
          }
          className="mb-3 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#3E4E6F] dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à la liste
        </Link>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          {vehicleType === "neuf" ? "Nouveau véhicule neuf" : "Nouveau véhicule d’occasion"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 dark:text-slate-300 font-medium">
          {vehicleType === "neuf"
            ? "Créer un modèle catalogue. Ses versions sont gérées séparément."
            : "Créer un exemplaire d’occasion avec marque, modèle et kilométrage."}
        </p>
      </div>
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations du véhicule</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <VehicleFormWithVersion showVersionSelector={vehicleType === "neuf"}>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Marque et modèle
                </h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <BrandModelFields
                    brands={brands}
                    modelsByBrand={modelsByBrand}
                  />
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Année
                    </label>
                    <YearField name="registrationYear" years={years} />
                  </div>
                  {vehicleType === "occasion" && (
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                        Prix
                      </label>
                      <input
                        name="price"
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="0.00"
                        className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <p className="text-xs text-slate-500 dark:text-slate-400">Prix exact de cet exemplaire.</p>
                    </div>
                  )}
                </div>
              </div>
            </VehicleFormWithVersion>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300">
                  Devise
                </label>
                <input 
                  name="currency" 
                  value="USD"
                  disabled
                  placeholder="USD"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-600 px-4 text-sm text-slate-600 dark:text-slate-400 placeholder:text-slate-400 cursor-not-allowed"
                />
              </div>
              {vehicleType === "occasion" && (
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300">
                  Kilométrage <span className="text-red-500">*</span>
                </label>
                <input
                  name="mileage"
                  type="number"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                  min="0"
                  step="1"
                  required
                  placeholder="Ex : 45000"
                />
              </div>
              )}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300">
                  Canal
                </label>
                <select 
                  name="channel" 
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                  defaultValue="PUBLIC"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="OFF_MARKET">Off Market</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300">
                  Statut
                </label>
                <select 
                  name="status" 
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                  defaultValue="AVAILABLE"
                >
                  <option value="AVAILABLE">Disponible</option>
                  {vehicleType === "occasion" ? (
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
                  {vehicleType === "occasion"
                    ? "Masqué = invisible sur le site. Vendu = badge côté client."
                    : "Masqué = invisible sur le site. Une version hors stock se masque dans Versions."}
                </p>
              </div>

            {vehicleType === "neuf" ? (
              <>
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-100">
                  Remplissez marque, modèle, version (optionnelle), puis les <strong>prix FOB / CIF</strong>, les caractéristiques et la description. Le kilométrage est fixé à 0 km.
                </div>
                <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
                  <h3 className="mb-4 text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Gestion des prix
                  </h3>
                  <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                    <input type="hidden" name="showPricesField" value="1" />
                    <input
                      type="checkbox"
                      name="showPrices"
                      value="true"
                      defaultChecked
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                    />
                    <span>
                      <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                        Afficher les prix sur le site
                      </span>
                      <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                        Décoché : « Prix sur devis » (aucun montant public). Plusieurs versions → fourchette min–max.
                      </span>
                    </span>
                  </label>
                  <VehiclePricingManager showExw={false} />
                </div>
                <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
                  <h3 className="mb-4 text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Caractéristiques techniques
                  </h3>
                  <VehicleTechnicalSpecsForm />
                </div>
              </>
            ) : (
              <>
                <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
                  <h3 className="mb-4 text-sm font-semibold text-slate-700 dark:text-slate-300">Gestion des prix</h3>
                  <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                    <input type="hidden" name="showPricesField" value="1" />
                    <input
                      type="checkbox"
                      name="showPrices"
                      value="true"
                      defaultChecked
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                    />
                    <span>
                      <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                        Afficher les prix sur le site
                      </span>
                      <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                        Décoché : « Prix sur devis » côté public (aucun montant dans le HTML).
                      </span>
                    </span>
                  </label>
                  <VehiclePricingManager showExw={false} />
                </div>
                <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
                  <h3 className="mb-4 text-sm font-semibold text-slate-700 dark:text-slate-300">Caractéristiques techniques</h3>
                  <VehicleTechnicalSpecsForm showFcrEligibility={false} />
                </div>
              </>
            )}

            {vehicleType === "neuf" ? (
              <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
                <h3 className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Images et Vidéos
                </h3>
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                  Les photos se gèrent <strong>par version</strong> après création du véhicule
                  (choisir une version, puis ajouter / réordonner / supprimer).
                  Créez d’abord le modèle, puis ouvrez une version dans{" "}
                  <Link href="/admin/trading/vehicles/versions" className="text-[#3E4E6F] underline dark:text-[#8A9AC0]">
                    Versions
                  </Link>
                  .
                </div>
              </div>
            ) : (
              <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300 mb-4">Images et Vidéos</h3>
                <VehicleMediaManager />
              </div>
            )}

            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 dark:text-slate-300 mb-1">Descriptions multilingues</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Texte strictement technique (motorisation, équipements, autonomie). Pas de prix, FOB/CIF ni estimations financières.
              </p>
              <div className="grid gap-5 md:grid-cols-3">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    Français
                  </label>
                  <textarea 
                    name="description_fr" 
                    placeholder="Description en français..."
                    rows={6}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    English
                  </label>
                  <textarea 
                    name="description_en" 
                    placeholder="Description in English..."
                    rows={6}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                    العربية
                  </label>
                  <textarea 
                    name="description_ar" 
                    placeholder="الوصف بالعربية..."
                    rows={6}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Créer le véhicule
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}



