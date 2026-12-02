import Link from "next/link"
import Image from "next/image"
import { ArrowRight } from "lucide-react"
import { getCatalogCoverUrl } from "@/lib/vehicle-helpers"
import { isVehicleSold } from "@/lib/vehicle-status"
import { formatInteger } from "@/lib/money"
import { formatCarsPrice } from "@/lib/amen-cars-ui"
import { carsPath } from "@/lib/cars-path"

export type CarsVehicleCardData = {
  id: string
  brand: string
  model: string
  year: number
  price: number
  currency: string
  showPrices: boolean
  mileage: number | null
  fuelType: string | null
  transmission: string | null
  status: string
  images: unknown
  technicalInfo?: unknown
  createdAt?: Date | string
}

export async function CarsVehicleCard({
  vehicle,
  locale,
  kmLabel,
  soldLabel,
  onRequestLabel,
  fuelLabel,
}: {
  vehicle: CarsVehicleCardData
  locale: string
  kmLabel: string
  soldLabel: string
  onRequestLabel: string
  fuelLabel?: string | null
  variant?: "list" | "grid"
}) {
  const cover = getCatalogCoverUrl(vehicle.images)
  const sold = isVehicleSold(vehicle.status)
  const priceLabel =
    vehicle.showPrices && vehicle.price > 0
      ? formatCarsPrice(vehicle.price, locale) || onRequestLabel
      : onRequestLabel
  const specs = [
    String(vehicle.year),
    vehicle.mileage != null
      ? `${formatInteger({ value: vehicle.mileage, locale })} ${kmLabel}`
      : null,
    fuelLabel || vehicle.fuelType,
    vehicle.transmission,
  ].filter(Boolean) as string[]
  const href = await carsPath(`/cars/vehicules/${vehicle.id}`)

  return (
    <Link href={href} className="group flex h-full flex-col">
      <div className="relative h-64 overflow-hidden bg-amen-bg-soft md:h-72">
        {cover ? (
          <Image
            src={cover}
            alt={`${vehicle.brand} ${vehicle.model}`}
            fill
            className="object-cover transition duration-700 ease-out group-hover:scale-[1.05]"
            sizes="(max-width: 768px) 100vw, 33vw"
            quality={65}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-amen-text-soft">{vehicle.brand}</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/45 via-transparent to-transparent opacity-70 transition-opacity duration-500 group-hover:opacity-90" />
        <span className="absolute left-4 top-4 text-[10px] font-medium uppercase tracking-[0.22em] text-white/90">
          {vehicle.year}
        </span>
        {sold ? (
          <span className="absolute inset-x-0 bottom-0 bg-[#0A0A0A] py-3 text-center text-sm font-semibold uppercase tracking-[0.28em] text-white md:text-base">
            {soldLabel}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col pt-5">
        <span className="mb-4 block h-px w-6 bg-[#E31B23] transition-all duration-500 group-hover:w-12" />
        <h3 className="cars-display-serif text-2xl font-medium text-amen-text-dark transition-colors group-hover:text-[#E31B23]">
          {vehicle.brand} {vehicle.model}
        </h3>
        <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-amen-text-soft">{specs.join("  ·  ")}</p>
        <p className="mt-auto flex items-end justify-between gap-3 pt-5">
          <span className="cars-price">{priceLabel}</span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-amen-text-soft transition-colors group-hover:text-[#E31B23]">
            <ArrowRight className="h-3 w-3" />
          </span>
        </p>
      </div>
    </Link>
  )
}
