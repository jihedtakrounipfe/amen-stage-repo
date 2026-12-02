import Link from "next/link"
import Image from "next/image"
import { notFound, redirect } from "next/navigation"
import {
  deleteAmenCarsVehicle,
  getAmenCarsAdminVehicle,
  translateAmenCarsDescription,
  updateAmenCarsVehicle,
} from "@/app/actions/amen-cars-vehicle"
import { getAmenCarsCatalogOptions } from "@/lib/amen-cars-catalog-options"
import { getCatalogCoverUrl } from "@/lib/vehicle-helpers"
import { ExportVehicleSpecsButton } from "@/app/admin/_components/ExportVehicleSpecsButton"
import { DeleteVehicleDialog } from "@/app/admin/_components/DeleteVehicleDialog"
import { CarsVehicleFields } from "../_components/CarsVehicleFields"

export const dynamic = "force-dynamic"

export default async function AdminAmenCarsEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const vehicle = await getAmenCarsAdminVehicle(id)
  if (!vehicle) notFound()

  const catalogOptions = await getAmenCarsCatalogOptions()
  const cover = getCatalogCoverUrl(vehicle.images)

  async function update(formData: FormData) {
    "use server"
    await updateAmenCarsVehicle(id, formData)
    redirect("/admin/cars")
  }

  async function remove() {
    "use server"
    await deleteAmenCarsVehicle(id)
    redirect("/admin/cars")
  }

  async function translateDesc(formData: FormData) {
    "use server"
    formData.set("vehicleId", id)
    const result = await translateAmenCarsDescription(formData)
    if (!result.success) {
      throw new Error(
        result.error === "EMPTY"
          ? "La description française est vide"
          : "Erreur lors de la traduction",
      )
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <Link
            href="/admin/cars"
            className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--cars-muted)] hover:text-[#E31B23]"
          >
            ← Catalogue
          </Link>
          <h1 className="mt-3 font-display text-4xl tracking-tight md:text-5xl">
            {vehicle.brand} {vehicle.model}
          </h1>
          <p className="mt-2 text-sm text-[var(--cars-muted)]">
            {vehicle.year}
            {vehicle.mileage != null ? ` · ${vehicle.mileage.toLocaleString("fr-TN")} km` : ""}
            {vehicle.showPrices
              ? ` · ${Math.round(vehicle.price).toLocaleString("fr-TN")} DT`
              : " · Prix sur demande"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {vehicle.status === "AVAILABLE" ? (
            <Link
              href={`/cars/vehicules/${vehicle.id}`}
              target="_blank"
              className="border border-[var(--cars-line)] px-4 py-2.5 text-sm font-semibold hover:border-[#E31B23]"
            >
              Voir sur le site
            </Link>
          ) : null}
          <ExportVehicleSpecsButton vehicleId={id} vehicleData={vehicle} />
          <DeleteVehicleDialog
            deleteAction={remove}
            vehicleName={`${vehicle.brand} ${vehicle.model} ${vehicle.year}`}
          />
        </div>
      </div>

      {cover ? (
        <div className="relative h-56 overflow-hidden bg-[#111] md:h-72">
          <Image
            src={cover}
            alt={`${vehicle.brand} ${vehicle.model}`}
            fill
            className="object-cover"
            sizes="(max-width: 1280px) 100vw, 1200px"
            quality={70}
            priority
          />
        </div>
      ) : null}

      <form id="main-form" action={update} className="bg-white px-6 py-8 dark:bg-[#111] md:px-10">
        <CarsVehicleFields
          catalogOptions={catalogOptions}
          vehicle={vehicle}
          translateDescriptionAction={translateDesc}
        />
        <div className="mt-10 flex justify-end border-t border-[var(--cars-line)] pt-6">
          <button
            type="submit"
            className="bg-[#0A0A0A] px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E31B23]"
          >
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  )
}
