import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { getSessionUser, assertPermission, requirePermission } from "@/lib/rbac"
import { getVehicleVersionById, updateVehicleVersion } from "@/app/actions/vehicle-version"
import { VehiclePricingManager } from "../../_components/VehiclePricingManager"
import { VehicleTechnicalSpecsForm } from "../../_components/VehicleTechnicalSpecsForm"
import { VersionImportDialog } from "../../_components/VersionImportDialog"
import { DuplicateVersionButton } from "../../_components/DuplicateVersionButton"
import { VehicleMediaManager } from "../../_components/VehicleMediaManager"
import { BrandModelFields } from "../../_components/BrandModelFields"
import { YearField } from "../../_components/YearField"
import { TechnicalInfo, PricingInfo, parseMediaItems } from "@/lib/vehicle-helpers"
import { getVehicleCatalogOptions } from "@/lib/vehicle-catalog-options"

export default async function EditVehicleVersionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:vehicles:read")
  const { id } = await params

  const result = await getVehicleVersionById(id)
  if (!result.success || !result.data) {
    notFound()
  }

  const version = result.data

  const { brands, modelsByBrand } = await getVehicleCatalogOptions()

  // Générer les années de 2000 à l'année actuelle + 1
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1999 + 2 }, (_, i) => currentYear + 1 - i)

  async function save(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const brand = String(formData.get("brand") || "").trim()
    const model = String(formData.get("model") || "").trim()
    const year = formData.get("year") ? Number(formData.get("year")) : null
    const versionName = String(formData.get("version") || "").trim()
    const description = String(formData.get("description") || "").trim() || undefined
    const basePrice = Number(formData.get("basePrice") || 0)
    const currency = String(formData.get("currency") || "USD").trim()

    const technicalInfoStr = formData.get("technicalInfo") as string | null
    const pricingInfoStr = formData.get("pricingInfo") as string | null
    const mediaStr = formData.get("media") as string | null
    const isActive = formData.get("isActive") === "on"

    const result = await updateVehicleVersion(id, {
      brand,
      model,
      year,
      version: versionName,
      description,
      basePrice,
      currency,
      images: parseMediaItems(mediaStr),
      technicalInfo: technicalInfoStr ? (JSON.parse(technicalInfoStr) as any) : undefined,
      pricingInfo: pricingInfoStr ? (JSON.parse(pricingInfoStr) as any) : undefined,
      isActive,
    })

    if (result.success) {
      redirect(`/admin/trading/vehicles/versions/${id}`)
    } else {
      throw new Error(result.error || "Erreur lors de la mise à jour de la version")
    }
  }

  const technicalInfo = version.technicalInfo as Partial<TechnicalInfo> | undefined
  const pricingInfo = version.pricingInfo as Partial<PricingInfo> | undefined
  const versionMedia = parseMediaItems(version.images)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Éditer la version
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            {version.brand} {version.model} {version.year ? `(${version.year})` : ''} - {version.version}
          </p>
        </div>
        <DuplicateVersionButton 
          versionId={version.id}
          versionName={version.version}
          brand={version.brand}
          model={version.model}
          year={version.year}
        />
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations de la version</h2>
        </div>
        <div className="p-6">
          <form action={save} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <BrandModelFields
                brands={brands}
                modelsByBrand={modelsByBrand}
                defaultBrand={version.brand}
                defaultModel={version.model}
              />
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Année (optionnel)
                </label>
                <YearField
                  name="year"
                  years={years}
                  defaultValue={version.year}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Version <span className="text-red-500">*</span>
                </label>
                <input 
                  name="version" 
                  defaultValue={version.version}
                  placeholder="Ex: Active, Premium, Sport"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required 
                />
              </div>
              <div className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-900/40">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={version.isActive}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                      Afficher cette version sur le site
                    </span>
                    <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                      Décochez pour la masquer (hors stock / indisponible) sans la supprimer. Vous pourrez la réafficher plus tard.
                    </span>
                  </span>
                </label>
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
                  defaultValue={version.basePrice}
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
                  defaultValue={version.currency}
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
                  defaultValue={version.description || ''}
                  placeholder="Description de la version..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                />
              </div>
            </div>

            {/* Informations sur l'import si disponible */}
            {version.importMetadata && (
              <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                  Informations d&apos;import
                </h3>
                <div className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <div className="grid gap-2 text-sm">
                    <div>
                      <span className="font-medium">Source:</span> {version.importMetadata.source || 'Manuel'}
                    </div>
                    {version.importMetadata.confidence && (
                      <div>
                        <span className="font-medium">Confiance:</span> {Math.round(version.importMetadata.confidence * 100)}%
                      </div>
                    )}
                    {version.importedAt && (
                      <div>
                        <span className="font-medium">Importé le:</span> {new Date(version.importedAt).toLocaleDateString('fr-FR')}
                      </div>
                    )}
                    {version.sourceDocument && (
                      <div>
                        <span className="font-medium">Document:</span>{' '}
                        <a href={version.sourceDocument} target="_blank" rel="noopener noreferrer" className="text-[#3E4E6F] dark:text-[#5A6A8F] hover:underline">
                          Voir le document
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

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
              <VehicleMediaManager versionId={version.id} currentMedia={versionMedia} />
            </div>

            {/* Section Caractéristiques techniques */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                Caractéristiques techniques
              </h3>
              <VehicleTechnicalSpecsForm initialData={technicalInfo} />
            </div>

            {/* Section Prix */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
                Structure de prix
              </h3>
              <VehiclePricingManager initialData={pricingInfo} />
            </div>

            {/* Statistiques */}
            {version.vehiclesCount !== undefined && (
              <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    Cette version est utilisée par <strong>{version.vehiclesCount}</strong> véhicule(s).
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
              <Link
                href="/admin/trading/vehicles/versions"
                className="px-6 py-2.5 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Annuler
              </Link>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
