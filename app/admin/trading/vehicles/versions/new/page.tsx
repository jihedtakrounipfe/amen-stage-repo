import { redirect } from "next/navigation"
import Link from "next/link"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { createVehicleVersion } from "@/app/actions/vehicle-version"
import { VehiclePricingManager } from "../../_components/VehiclePricingManager"
import { VehicleTechnicalSpecsForm } from "../../_components/VehicleTechnicalSpecsForm"
import { VersionImportDialog } from "../../_components/VersionImportDialog"
import { VehicleMediaManager } from "../../_components/VehicleMediaManager"
import { BrandModelFields } from "../../_components/BrandModelFields"
import { YearField } from "../../_components/YearField"
import { parseMediaItems } from "@/lib/vehicle-helpers"
import { getVehicleCatalogOptions } from "@/lib/vehicle-catalog-options"

export default async function NewVehicleVersionPage({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string; model?: string; year?: string; returnTo?: string }>
}) {
  await assertPermission((await getSessionUser()).id, "trading:vehicles:create")
  const params = await searchParams

  // Restreint aux chemins internes de l'admin pour éviter une redirection ouverte
  const cancelHref =
    params.returnTo?.startsWith("/admin/") && !params.returnTo.startsWith("//")
      ? params.returnTo
      : "/admin/trading/vehicles/versions"

  const { brands, modelsByBrand } = await getVehicleCatalogOptions()

  // Générer les années de 2000 à l'année actuelle + 1
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1999 + 2 }, (_, i) => currentYear + 1 - i)

  async function create(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:create")

    const brand = String(formData.get("brand") || "").trim()
    const model = String(formData.get("model") || "").trim()
    const year = formData.get("year") ? Number(formData.get("year")) : null
    const version = String(formData.get("version") || "").trim()
    const description = String(formData.get("description") || "").trim() || undefined
    const basePrice = Number(formData.get("basePrice") || 0)
    const currency = String(formData.get("currency") || "USD").trim()

    const technicalInfoStr = formData.get("technicalInfo") as string | null
    const pricingInfoStr = formData.get("pricingInfo") as string | null
    const mediaStr = formData.get("media") as string | null

    const result = await createVehicleVersion({
      brand,
      model,
      year,
      version,
      description,
      basePrice,
      currency,
      images: mediaStr ? parseMediaItems(mediaStr) : undefined,
      technicalInfo: technicalInfoStr ? (JSON.parse(technicalInfoStr) as any) : undefined,
      pricingInfo: pricingInfoStr ? (JSON.parse(pricingInfoStr) as any) : undefined,
    })

    if (result.success) {
      redirect(`/admin/trading/vehicles/versions/${result.data.id}`)
    } else {
      throw new Error(result.error || "Erreur lors de la création de la version")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Nouvelle version de véhicule
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 dark:text-slate-300 font-medium">
          Créer une nouvelle version avec ses caractéristiques techniques et prix
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations de la version</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <BrandModelFields
                brands={brands}
                modelsByBrand={modelsByBrand}
                defaultBrand={params.brand || ""}
                defaultModel={params.model || ""}
              />
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Année (optionnel)
                </label>
                <YearField
                  name="year"
                  years={years}
                  defaultValue={params.year || ""}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Version <span className="text-red-500">*</span>
                </label>
                <input 
                  name="version" 
                  placeholder="Ex: Active, Premium, Sport"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required 
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Prix de base <span className="text-red-500">*</span>
                </label>
                <input 
                  name="basePrice" 
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  required 
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Devise
                </label>
                <input 
                  name="currency" 
                  value="USD"
                  disabled
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-600 px-4 text-sm text-slate-600 dark:text-slate-400 cursor-not-allowed"
                />
              </div>
              <div className="md:col-span-2 space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <textarea 
                  name="description" 
                  rows={3}
                  placeholder="Description de la version..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                />
              </div>
            </div>

            {/* Import depuis document */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                Import depuis document (IA)
              </h3>
              <VersionImportDialog />
            </div>

            {/* Section Photos et vidéos */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Photos et vidéos de la version
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Ajoutez des photos propres à cette version si elles diffèrent.
                Si vous laissez vide, le site réutilise automatiquement les photos de la
                <strong> version principale</strong> (celle liée au véhicule), sinon celles du véhicule.
              </p>
              <VehicleMediaManager />
            </div>

            {/* Section Caractéristiques techniques */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                Caractéristiques techniques
              </h3>
              <VehicleTechnicalSpecsForm />
            </div>

            {/* Section Prix */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                Structure de prix
              </h3>
              <VehiclePricingManager />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
              <Link
                href={cancelHref}
                className="px-6 py-2.5 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Annuler
              </Link>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Créer la version
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
