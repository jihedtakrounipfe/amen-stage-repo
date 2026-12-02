import { BrandModelFields } from "@/app/admin/trading/vehicles/_components/BrandModelFields"
import { YearField } from "@/app/admin/trading/vehicles/_components/YearField"
import { VehicleMediaManager } from "@/app/admin/trading/vehicles/_components/VehicleMediaManager"
import { VehicleTechnicalSpecsForm } from "@/app/admin/trading/vehicles/_components/VehicleTechnicalSpecsForm"
import { TranslateFieldButton } from "@/app/admin/_components/TranslateFieldButton"
import type { MediaItem, TechnicalInfo } from "@/lib/vehicle-helpers"
import { CARS_BODY_TYPES, TUNISIA_GOVERNORATES, getCarsListingMeta } from "@/lib/amen-cars-meta"
import type { AmenCarsCatalogOptions } from "@/lib/amen-cars-catalog-options"

const fieldClass = "cars-field dark:text-white"

export function CarsVehicleFields({
  catalogOptions,
  vehicle,
  translateDescriptionAction,
}: {
  catalogOptions: AmenCarsCatalogOptions
  vehicle?: {
    id?: string
    brand: string
    model: string
    year: number
    price: number
    mileage: number | null
    fuelType: string | null
    transmission: string | null
    color: string | null
    status: string
    channel: string
    showPrices: boolean
    description: unknown
    images: unknown
    technicalInfo?: unknown
  }
  translateDescriptionAction?: (formData: FormData) => Promise<void>
}) {
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1994 + 2 }, (_, i) => currentYear + 1 - i)
  const description = (vehicle?.description as { fr?: string; en?: string; ar?: string }) || {}
  const meta = getCarsListingMeta(vehicle?.technicalInfo)
  const technicalInfo = (vehicle?.technicalInfo as Partial<TechnicalInfo>) || {}
  const registrationYear =
    (technicalInfo.general as { registrationYear?: number } | undefined)?.registrationYear ||
    vehicle?.year ||
    currentYear

  return (
    <div className="space-y-10">
      <Section title="Identité" hint="Marque, modèle et année — catalogue partagé avec Tritonis.">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="md:col-span-2">
            <BrandModelFields
              brands={catalogOptions.brands}
              modelsByBrand={catalogOptions.modelsByBrand}
              defaultBrand={vehicle?.brand || ""}
              defaultModel={vehicle?.model || ""}
            />
          </div>
          <label className="block space-y-2">
            <span className="cars-label">Année</span>
            <YearField
              name="registrationYear"
              years={years}
              defaultValue={registrationYear}
              required
            />
          </label>
          <label>
            <span className="cars-label">Couleur</span>
            <input name="color" defaultValue={vehicle?.color || ""} className={fieldClass} />
          </label>
        </div>
      </Section>

      <Section title="Publication" hint="Visibilité sur cars.amenglobal.tn.">
        <div className="grid gap-6 md:grid-cols-2">
          <label>
            <span className="cars-label">Canal</span>
            <select name="channel" defaultValue={vehicle?.channel || "PUBLIC"} className={fieldClass}>
              <option value="PUBLIC">Public</option>
              <option value="OFF_MARKET">Off Market</option>
            </select>
          </label>
          <label>
            <span className="cars-label">Statut</span>
            <select name="status" defaultValue={vehicle?.status || "AVAILABLE"} className={fieldClass}>
              <option value="AVAILABLE">En ligne</option>
              <option value="SOLD">Vendue</option>
              <option value="HIDDEN">Masquée</option>
              <option value="INCOMING">En arrivage</option>
            </select>
          </label>
        </div>
      </Section>

      <Section title="Tarif" hint="Prix public en dinars tunisiens.">
        <div className="grid gap-6 md:grid-cols-2">
          <label>
            <span className="cars-label">Prix (TND)</span>
            <input
              name="price"
              type="number"
              min={0}
              step="1"
              required
              defaultValue={vehicle?.price ?? 0}
              className={fieldClass}
            />
          </label>
        </div>
        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--cars-line)] bg-[var(--cars-paper)] p-4 dark:bg-[#0A0A0A]">
          <input type="hidden" name="showPricesField" value="1" />
          <input
            type="checkbox"
            name="showPrices"
            value="true"
            defaultChecked={vehicle?.showPrices !== false}
            className="mt-1 h-4 w-4 accent-[#E31B23]"
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--cars-ink)]">
              Afficher le prix sur le site
            </span>
            <span className="mt-1 block text-xs text-[var(--cars-muted)]">
              Décoché : « Sur demande » côté public (aucun montant affiché).
            </span>
          </span>
        </label>
      </Section>

      <Section title="Caractéristiques catalogue" hint="Filtres rapides du showroom public.">
        <div className="grid gap-6 md:grid-cols-2">
          <label>
            <span className="cars-label">Kilométrage</span>
            <input
              name="mileage"
              type="number"
              min={0}
              required
              defaultValue={vehicle?.mileage ?? 0}
              className={fieldClass}
            />
          </label>
          <label>
            <span className="cars-label">Carburant</span>
            <select name="fuelType" defaultValue={vehicle?.fuelType || "essence"} className={fieldClass}>
              <option value="essence">Essence</option>
              <option value="diesel">Diesel</option>
              <option value="hybrid">Hybride</option>
              <option value="electric">Électrique</option>
            </select>
          </label>
          <label>
            <span className="cars-label">Boîte</span>
            <select name="transmission" defaultValue={vehicle?.transmission || "Manuelle"} className={fieldClass}>
              <option value="Manuelle">Manuelle</option>
              <option value="Automatique">Automatique</option>
            </select>
          </label>
          <label>
            <span className="cars-label">Carrosserie</span>
            <select name="bodyType" defaultValue={meta.bodyType || "berline"} className={fieldClass}>
              {CARS_BODY_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="cars-label">Gouvernorat (interne)</span>
            <select name="governorate" defaultValue={meta.governorate || "Tunis"} className={fieldClass}>
              {TUNISIA_GOVERNORATES.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </label>
        </div>
      </Section>

      <Section title="Fiche technique" hint="Toutes les sections comme sur Tritonis (moteur, dimensions, équipements…).">
        <VehicleTechnicalSpecsForm initialData={technicalInfo} showFcrEligibility={false} />
      </Section>

      <Section title="Textes" hint="Français prioritaire. Contenu technique, sans prix ni estimations.">
        <label className="block">
          <span className="cars-label">Description (FR)</span>
          {translateDescriptionAction ? (
            <div className="flex gap-2">
              <textarea
                name="description_fr"
                rows={5}
                defaultValue={description.fr || ""}
                className={`${fieldClass} flex-1 resize-y`}
              />
              <div className="pt-1">
                <TranslateFieldButton
                  fieldName="description_fr"
                  translateAction={translateDescriptionAction}
                  fieldLabel="description"
                />
              </div>
            </div>
          ) : (
            <textarea
              name="description_fr"
              rows={5}
              defaultValue={description.fr || ""}
              className={`${fieldClass} resize-y`}
            />
          )}
        </label>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <label>
            <span className="cars-label">Description (EN)</span>
            <textarea
              name="description_en"
              rows={4}
              defaultValue={description.en || ""}
              className={`${fieldClass} resize-y`}
            />
          </label>
          <label>
            <span className="cars-label">Description (AR)</span>
            <textarea
              name="description_ar"
              rows={4}
              defaultValue={description.ar || ""}
              className={`${fieldClass} resize-y`}
              dir="rtl"
            />
          </label>
        </div>
      </Section>

      <Section title="Photos" hint="Upload, compression WebP, stockage Blob — même circuit que Tritonis.">
        <VehicleMediaManager
          vehicleId={vehicle?.id}
          currentMedia={vehicle?.images as MediaItem[] | undefined}
          businessUnit="AMEN"
        />
      </Section>
    </div>
  )
}

function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children: React.ReactNode
}) {
  return (
    <section className="border-t border-[var(--cars-line)] pt-8">
      <div className="mb-6">
        <h2 className="font-display text-2xl">{title}</h2>
        <p className="mt-1 text-sm text-[var(--cars-muted)]">{hint}</p>
      </div>
      {children}
    </section>
  )
}
