"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Car, Edit2, ExternalLink, Filter, Search, X } from "lucide-react"
import { FilterMultiCheckbox } from "./FilterMultiCheckbox"

export type CarsAdminVehicleRow = {
  id: string
  brand: string
  model: string
  year: number
  price: number
  mileage: number | null
  fuelType: string | null
  transmission: string | null
  status: string
  channel: string
  showPrices: boolean
}

const STATUS_OPTIONS = [
  { value: "AVAILABLE", label: "En ligne" },
  { value: "SOLD", label: "Vendue" },
  { value: "HIDDEN", label: "Masquée" },
  { value: "INCOMING", label: "En arrivage" },
]

function statusLabel(status: string) {
  return STATUS_OPTIONS.find((entry) => entry.value === status)?.label ?? status
}

export function CarsVehiclesFilters({ vehicles }: { vehicles: CarsAdminVehicleRow[] }) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedBrand, setSelectedBrand] = useState("all")
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [selectedYears, setSelectedYears] = useState<string[]>([])
  const [selectedFuels, setSelectedFuels] = useState<string[]>([])
  const [selectedTransmissions, setSelectedTransmissions] = useState<string[]>([])
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    setSelectedModels([])
  }, [selectedBrand])

  const brands = useMemo(
    () => [...new Set(vehicles.map((v) => v.brand))].sort((a, b) => a.localeCompare(b, "fr")),
    [vehicles],
  )

  const scopedVehicles = useMemo(
    () =>
      selectedBrand === "all"
        ? vehicles
        : vehicles.filter((v) => v.brand === selectedBrand),
    [vehicles, selectedBrand],
  )

  const modelOptions = useMemo(
    () => [...new Set(scopedVehicles.map((v) => v.model))].sort((a, b) => a.localeCompare(b, "fr")),
    [scopedVehicles],
  )

  const years = useMemo(
    () => [...new Set(scopedVehicles.map((v) => v.year))].sort((a, b) => b - a),
    [scopedVehicles],
  )

  const fuels = useMemo(
    () =>
      [...new Set(scopedVehicles.map((v) => v.fuelType).filter(Boolean))].sort() as string[],
    [scopedVehicles],
  )

  const transmissions = useMemo(
    () =>
      [...new Set(scopedVehicles.map((v) => v.transmission).filter(Boolean))].sort() as string[],
    [scopedVehicles],
  )

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return vehicles.filter((v) => {
      if (selectedBrand !== "all" && v.brand !== selectedBrand) return false
      if (selectedModels.length > 0 && !selectedModels.includes(v.model)) return false
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(v.status)) return false
      if (selectedYears.length > 0 && !selectedYears.includes(String(v.year))) return false
      if (selectedFuels.length > 0 && (!v.fuelType || !selectedFuels.includes(v.fuelType))) return false
      if (
        selectedTransmissions.length > 0 &&
        (!v.transmission || !selectedTransmissions.includes(v.transmission))
      ) {
        return false
      }
      if (q && !`${v.brand} ${v.model} ${v.year}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [
    vehicles,
    searchQuery,
    selectedBrand,
    selectedModels,
    selectedStatuses,
    selectedYears,
    selectedFuels,
    selectedTransmissions,
  ])

  const hasActiveFilters =
    selectedBrand !== "all" ||
    selectedModels.length > 0 ||
    selectedStatuses.length > 0 ||
    selectedYears.length > 0 ||
    selectedFuels.length > 0 ||
    selectedTransmissions.length > 0 ||
    searchQuery

  const resetFilters = () => {
    setSelectedBrand("all")
    setSelectedModels([])
    setSelectedStatuses([])
    setSelectedYears([])
    setSelectedFuels([])
    setSelectedTransmissions([])
    setSearchQuery("")
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cars-muted)]" />
          <input
            type="text"
            placeholder="Rechercher marque, modèle…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border border-[var(--cars-line)] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#E31B23] dark:bg-[#111]"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-2 border px-4 py-2.5 text-sm font-semibold transition-colors ${
            showFilters || hasActiveFilters
              ? "border-[#E31B23] bg-[#E31B23] text-white"
              : "border-[var(--cars-line)] bg-white text-[var(--cars-ink)] dark:bg-[#111]"
          }`}
        >
          <Filter className="h-4 w-4" />
          Filtres
          {hasActiveFilters ? (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">actifs</span>
          ) : null}
        </button>
      </div>

      {showFilters ? (
        <div className="border border-[var(--cars-line)] bg-white p-4 dark:bg-[#111]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.16em]">Filtres occasions</h3>
              <p className="mt-1 text-xs text-[var(--cars-muted)]">
                Occasions uniquement — pas de versions catalogue
              </p>
            </div>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E31B23]"
              >
                <X className="h-3.5 w-3.5" />
                Réinitialiser
              </button>
            ) : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FilterSelect
              label="Marque"
              value={selectedBrand}
              onChange={setSelectedBrand}
              options={[
                { value: "all", label: "Toutes" },
                ...brands.map((b) => ({ value: b, label: b })),
              ]}
            />
            <FilterMultiCheckbox
              label="Modèles"
              options={modelOptions}
              selected={selectedModels}
              onChange={setSelectedModels}
            />
            <FilterMultiCheckbox
              label="Statut"
              options={STATUS_OPTIONS.map((entry) => entry.value)}
              selected={selectedStatuses}
              onChange={setSelectedStatuses}
              optionLabels={Object.fromEntries(STATUS_OPTIONS.map((entry) => [entry.value, entry.label]))}
            />
            <FilterMultiCheckbox
              label="Année"
              options={years.map(String)}
              selected={selectedYears}
              onChange={setSelectedYears}
            />
            <FilterMultiCheckbox
              label="Carburant"
              options={fuels}
              selected={selectedFuels}
              onChange={setSelectedFuels}
            />
            <FilterMultiCheckbox
              label="Boîte"
              options={transmissions}
              selected={selectedTransmissions}
              onChange={setSelectedTransmissions}
            />
          </div>
          <p className="mt-4 border-t border-[var(--cars-line)] pt-3 text-sm text-[var(--cars-muted)]">
            {filtered.length} fiche{filtered.length > 1 ? "s" : ""} trouvée
            {filtered.length !== vehicles.length ? ` sur ${vehicles.length}` : ""}
          </p>
        </div>
      ) : null}

      <div className="overflow-hidden border border-[var(--cars-line)] bg-white dark:bg-[#111]">
        <div className="flex items-center gap-2 border-b border-[var(--cars-line)] bg-[var(--cars-paper)] px-5 py-4 dark:bg-[#0A0A0A]">
          <Car className="h-4 w-4 text-[#E31B23]" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em]">Liste des occasions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--cars-line)] text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cars-muted)]">
                <th className="px-5 py-3">Véhicule</th>
                <th className="px-5 py-3">Année</th>
                <th className="px-5 py-3">Prix TND</th>
                <th className="px-5 py-3">Statut</th>
                <th className="px-5 py-3">Km</th>
                <th className="px-5 py-3">Carburant</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cars-line)]">
              {filtered.map((v) => (
                <tr key={v.id} className="hover:bg-[var(--cars-paper)]/80">
                  <td className="px-5 py-3.5 font-semibold">
                    {v.brand} {v.model}
                  </td>
                  <td className="px-5 py-3.5">{v.year}</td>
                  <td className="px-5 py-3.5 font-semibold tabular-nums">
                    {v.showPrices ? `${Math.round(v.price).toLocaleString("fr-TN")} DT` : "Sur demande"}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {statusLabel(v.status)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 tabular-nums text-[var(--cars-muted)]">
                    {v.mileage != null ? `${v.mileage.toLocaleString("fr-TN")} km` : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-[var(--cars-muted)]">{v.fuelType || "—"}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-3">
                      {v.status === "AVAILABLE" ? (
                        <Link
                          href={`/cars/vehicules/${v.id}`}
                          target="_blank"
                          className="text-[var(--cars-muted)] hover:text-[#E31B23]"
                          title="Voir sur le site"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      ) : null}
                      <Link
                        href={`/admin/cars/${v.id}`}
                        className="text-[var(--cars-muted)] hover:text-[#E31B23]"
                        title="Modifier"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-[var(--cars-muted)]">Aucune fiche correspondante.</p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: Array<{ value: string; label: string }>
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cars-muted)]">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[var(--cars-line)] bg-white px-3 py-2 text-sm outline-none focus:border-[#E31B23] dark:bg-[#111]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </label>
  )
}
