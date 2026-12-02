import Link from "next/link"
import { redirect } from "next/navigation"
import { createAmenCarsVehicle } from "@/app/actions/amen-cars-vehicle"
import { getAmenCarsCatalogOptions } from "@/lib/amen-cars-catalog-options"
import { CarsVehicleFields } from "../_components/CarsVehicleFields"

export const dynamic = "force-dynamic"

export default async function AdminAmenCarsNewPage() {
  const catalogOptions = await getAmenCarsCatalogOptions()

  async function create(formData: FormData) {
    "use server"
    const result = await createAmenCarsVehicle(formData)
    if (result.success && result.id) redirect(`/admin/cars/${result.id}`)
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/admin/cars"
          className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--cars-muted)] hover:text-[#E31B23]"
        >
          ← Catalogue
        </Link>
        <h1 className="mt-3 font-display text-4xl tracking-tight md:text-5xl">Nouvelle fiche</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--cars-muted)]">
          Créez l’annonce avec marque/modèle du catalogue, fiche technique complète et photos.
          Indépendant de Tritonis et Amen Assistance.
        </p>
      </div>
      <form action={create} className="bg-white px-6 py-8 dark:bg-[#111] md:px-10">
        <CarsVehicleFields catalogOptions={catalogOptions} />
        <div className="mt-10 flex justify-end border-t border-[var(--cars-line)] pt-6">
          <button
            type="submit"
            className="bg-[#0A0A0A] px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E31B23]"
          >
            Créer la fiche
          </button>
        </div>
      </form>
    </div>
  )
}
