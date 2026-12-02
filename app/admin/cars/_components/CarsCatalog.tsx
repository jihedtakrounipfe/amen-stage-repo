"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { ExternalLink, Plus, Search } from "lucide-react"

export type CarsCatalogVehicle = {
  id: string
  brand: string
  model: string
  year: number
  price: number
  mileage: number | null
  fuelType: string | null
  transmission: string | null
  status: string
  showPrices: boolean
  coverUrl: string | null
}

const STATUS_FILTERS = [
  { id: "all", label: "Toutes" },
  { id: "AVAILABLE", label: "En ligne" },
  { id: "SOLD", label: "Vendues" },
  { id: "HIDDEN", label: "Masquées" },
] as const

function statusLabel(status: string) {
  if (status === "AVAILABLE") return "En ligne"
  if (status === "SOLD") return "Vendue"
  if (status === "HIDDEN") return "Masquée"
  return status
}

function formatTnd(value: number) {
  return `${Math.round(value).toLocaleString("fr-TN")} DT`
}

export function CarsCatalog({ vehicles }: { vehicles: CarsCatalogVehicle[] }) {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<string>("all")

  const stats = useMemo(() => {
    const online = vehicles.filter((v) => v.status === "AVAILABLE").length
    const sold = vehicles.filter((v) => v.status === "SOLD").length
    const hidden = vehicles.filter((v) => v.status === "HIDDEN").length
    const stock = vehicles
      .filter((v) => v.status === "AVAILABLE")
      .reduce((sum, v) => sum + v.price, 0)
    return { online, sold, hidden, stock, total: vehicles.length }
  }, [vehicles])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return vehicles.filter((vehicle) => {
      if (status !== "all" && vehicle.status !== status) return false
      if (!q) return true
      return `${vehicle.brand} ${vehicle.model} ${vehicle.year}`.toLowerCase().includes(q)
    })
  }, [vehicles, query, status])

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--cars-muted)]">
            Amen Cars
          </p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-[var(--cars-ink)] md:text-5xl">
            Nos voitures
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--cars-muted)]">
            Catalogue du showroom virtuel. Chaque fiche est une occasion en dinars, séparée de Tritonis et d’Amen Assistance.
          </p>
        </div>
        <Link
          href="/admin/cars/new"
          className="inline-flex items-center justify-center gap-2 bg-[#0A0A0A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E31B23]"
        >
          <Plus className="h-4 w-4" />
          Nouvelle fiche
        </Link>
      </div>

      <div className="grid gap-px overflow-hidden border border-[var(--cars-line)] bg-[var(--cars-line)] sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="En ligne" value={String(stats.online)} />
        <Stat label="Vendues" value={String(stats.sold)} />
        <Stat label="Masquées" value={String(stats.hidden)} />
        <Stat label="Valeur en ligne" value={formatTnd(stats.stock)} />
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setStatus(filter.id)}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                status === filter.id
                  ? "bg-[#0A0A0A] text-white"
                  : "bg-white text-[var(--cars-muted)] hover:text-[var(--cars-ink)] dark:bg-[#111]"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <label className="relative block w-full md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cars-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Marque, modèle…"
            className="w-full border border-[var(--cars-line)] bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#E31B23] dark:bg-[#111]"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-dashed border-[var(--cars-line)] px-8 py-16 text-center">
          <p className="font-display text-2xl">Aucune fiche</p>
          <p className="mt-2 text-sm text-[var(--cars-muted)]">
            {vehicles.length === 0
              ? "Ajoutez la première occasion du showroom virtuel."
              : "Aucun résultat pour cette recherche."}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((vehicle) => (
            <article
              key={vehicle.id}
              className="group overflow-hidden border border-[var(--cars-line)] bg-white dark:bg-[#111]"
            >
              <Link href={`/admin/cars/${vehicle.id}`} className="block">
                <div className="relative aspect-[16/10] overflow-hidden bg-[#111]">
                  {vehicle.coverUrl ? (
                    <Image
                      src={vehicle.coverUrl}
                      alt={`${vehicle.brand} ${vehicle.model}`}
                      fill
                      className="object-cover transition duration-500 group-hover:scale-[1.04]"
                      sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                      quality={65}
                    />
                  ) : (
                    <div className="flex h-full items-end p-5 text-white/40">
                      <span className="text-xs uppercase tracking-[0.2em]">Sans photo</span>
                    </div>
                  )}
                  <span
                    className={`absolute left-3 top-3 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${
                      vehicle.status === "AVAILABLE"
                        ? "bg-white text-[#0A0A0A]"
                        : vehicle.status === "SOLD"
                          ? "bg-[#E31B23] text-white"
                          : "bg-black/70 text-white"
                    }`}
                  >
                    {statusLabel(vehicle.status)}
                  </span>
                </div>
                <div className="space-y-3 p-5">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--cars-muted)]">
                      {vehicle.year}
                      {vehicle.fuelType ? ` · ${vehicle.fuelType}` : ""}
                    </p>
                    <h2 className="mt-1 font-display text-2xl leading-tight">
                      {vehicle.brand} {vehicle.model}
                    </h2>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="text-lg font-semibold">
                      {vehicle.showPrices ? formatTnd(vehicle.price) : "Prix sur demande"}
                    </p>
                    <p className="text-xs text-[var(--cars-muted)]">
                      {vehicle.mileage != null ? `${vehicle.mileage.toLocaleString("fr-TN")} km` : ""}
                    </p>
                  </div>
                </div>
              </Link>
              <div className="flex border-t border-[var(--cars-line)] text-xs font-semibold uppercase tracking-[0.14em]">
                <Link
                  href={`/admin/cars/${vehicle.id}`}
                  className="flex-1 px-4 py-3 text-center hover:bg-[var(--cars-paper)]"
                >
                  Modifier
                </Link>
                {vehicle.status === "AVAILABLE" ? (
                  <Link
                    href={`/cars/vehicules/${vehicle.id}`}
                    target="_blank"
                    className="flex flex-1 items-center justify-center gap-1.5 border-l border-[var(--cars-line)] px-4 py-3 text-center hover:bg-[var(--cars-paper)]"
                  >
                    Site
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-5 py-5 dark:bg-[#111]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--cars-muted)]">{label}</p>
      <p className="mt-2 font-display text-3xl tracking-tight">{value}</p>
    </div>
  )
}
