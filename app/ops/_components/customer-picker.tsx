"use client"

import { useEffect, useMemo, useState } from "react"
import { ChevronRight, MapPin, Plus, Search, X } from "lucide-react"
import { CUSTOMER_TYPES, customerType } from "@/lib/ops/customer-types"
import { fold, partyMatches } from "@/lib/ops/tunisia"
import type { TourPack } from "@/lib/ops/tour-pack"
import { CUSTOMER_TYPE_ICONS } from "./customer-type"
import { distanceMeters, formatDistance } from "@/lib/ops/live"
import { HEALTH_COLORS, type CustomerHealth } from "@/lib/ops/customer-health"
import type { Position } from "./field-utils"

/** Distance du téléphone au client (m), si les deux positions sont connues. */
export function distanceTo(position: Position | null | undefined, customer: { lat?: number | null; lng?: number | null }) {
  if (!position || customer.lat == null || customer.lng == null) return null
  return Math.round(distanceMeters(position, { lat: customer.lat, lng: customer.lng }))
}

export type PickerCustomer = TourPack["customers"][number]
export type PickerZone = NonNullable<TourPack["zones"]>[number]
export type PickerPlace = { governorate: string | null; delegation: string | null; zoneId: string | null }

const MEMORY = "amen-ops-finder"
const NO_ZONE = "__none__"

function remember(): (PickerPlace & { type: string | null }) | null {
  try {
    return JSON.parse(localStorage.getItem(MEMORY) || "null")
  } catch {
    return null
  }
}

function tnd(millimes: number) {
  return `${Math.round(millimes / 1000).toLocaleString("fr-FR")} TND`
}

function Chip({ active, onClick, children, count }: { active?: boolean; onClick: () => void; children: React.ReactNode; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition ${
        active ? "bg-violet-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
      }`}
    >
      {children}
      {count !== undefined ? <span className={`text-xs ${active ? "text-white/75" : "text-slate-400"}`}>{count}</span> : null}
    </button>
  )
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[4.5rem] shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <div className="-mr-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-1 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
    </div>
  )
}

function countBy<T>(rows: T[], key: (row: T) => string | null | undefined) {
  const map = new Map<string, number>()
  for (const row of rows) {
    const value = key(row)
    if (value) map.set(value, (map.get(value) ?? 0) + 1)
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr"))
}

/**
 * Choix d'un client sur le terrain : recherche (nom, surnom, gérant, matricule, CIN, téléphone)
 * et filtres par lieu — gouvernorat → délégation → secteur — et par type de commerce.
 * Le dernier lieu choisi est retenu sur le téléphone.
 */
export function CustomerPicker({
  customers,
  zones = [],
  openByCustomer,
  selectedId,
  onSelect,
  onAdd,
  autoFocus,
  limit = 40,
  stickyAdd = false,
  position = null,
  healthOf,
}: {
  customers: PickerCustomer[]
  zones?: PickerZone[]
  openByCustomer?: Map<string, number>
  selectedId?: string
  onSelect: (customer: PickerCustomer) => void
  onAdd?: (prefill: PickerPlace & { name: string }) => void
  autoFocus?: boolean
  limit?: number
  /** Dans une fenêtre qui défile : « Nouveau client » reste collé en bas. */
  stickyAdd?: boolean
  /** Position du téléphone : les clients les plus proches passent en tête, avec leur distance. */
  position?: Position | null
  /** Santé commerciale du client (retard, comptant seulement, bloqué). */
  healthOf?: (customer: PickerCustomer) => CustomerHealth | null
}) {
  const [query, setQuery] = useState("")
  const [governorate, setGovernorate] = useState<string | null>(null)
  const [delegation, setDelegation] = useState<string | null>(null)
  const [zoneId, setZoneId] = useState<string | null>(null)
  const [type, setType] = useState<string | null>(null)

  useEffect(() => {
    const saved = remember()
    if (!saved) return
    setGovernorate(saved.governorate)
    setDelegation(saved.delegation)
    setZoneId(saved.zoneId)
    setType(saved.type)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(MEMORY, JSON.stringify({ governorate, delegation, zoneId, type }))
    } catch {
      // Pas de mémoire disponible : les filtres repartent à zéro, sans gêne.
    }
  }, [governorate, delegation, zoneId, type])

  const zoneById = useMemo(() => new Map(zones.map((zone) => [zone.id, zone])), [zones])
  const placeOf = (customer: PickerCustomer) => {
    const zone = customer.zoneId ? zoneById.get(customer.zoneId) : undefined
    return {
      governorate: customer.governorate || zone?.governorate || null,
      delegation: customer.delegation || zone?.delegation || null,
      zone,
    }
  }

  const inGov = customers.filter((customer) => !governorate || fold(placeOf(customer).governorate) === fold(governorate))
  const inDel = inGov.filter((customer) => !delegation || fold(placeOf(customer).delegation) === fold(delegation))
  const inZone = inDel.filter((customer) =>
    !zoneId ? true : zoneId === NO_ZONE ? !customer.zoneId : customer.zoneId === zoneId,
  )
  const inType = inZone.filter((customer) => !type || customerType(customer.category).value === type)
  // Une recherche par nom porte sur tous les clients : un filtre de lieu oublié ne doit jamais cacher un client
  // (ex. client ajouté sans gouvernorat). Les clients ajoutés sur ce téléphone passent en tête.
  const searching = query.trim().length > 0
  const filtered = searching ? customers.filter((customer) => partyMatches(customer, query)) : inType
  // Avec le GPS : du plus proche au plus loin (les clients sans position à la fin).
  const near = (customer: PickerCustomer) => distanceTo(position, customer) ?? Number.POSITIVE_INFINITY
  const ordered = position ? [...filtered].sort((a, b) => near(a) - near(b)) : filtered
  const results = [...ordered.filter((customer) => customer.local), ...ordered.filter((customer) => !customer.local)]
  const hiddenByFilters = searching && (governorate || type) ? filtered.length - inType.filter((customer) => partyMatches(customer, query)).length : 0

  const governorates = countBy(customers, (customer) => placeOf(customer).governorate)
  const delegations = governorate ? countBy(inGov, (customer) => placeOf(customer).delegation) : []
  const sectorCounts = delegation || governorate ? countBy(inDel, (customer) => customer.zoneId || NO_ZONE) : []
  // Types dans l'ordre métier (épicerie, superette, grossiste…), pas par ordre alphabétique.
  const typeRank = (value: string) => {
    const index = CUSTOMER_TYPES.findIndex((item) => item.value === value)
    return index < 0 ? 99 : index
  }
  const types = countBy(inZone, (customer) => customerType(customer.category).value).sort((a, b) => typeRank(a[0]) - typeRank(b[0]))

  const reset = (level: "gov" | "del" | "zone") => {
    if (level === "gov") setGovernorate(null)
    if (level === "gov" || level === "del") setDelegation(null)
    setZoneId(null)
  }

  return (
    <div className="space-y-3">
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus={autoFocus}
          placeholder="Nom, surnom, gérant, matricule, CIN, téléphone…"
          className="block min-h-12 w-full rounded-2xl border-0 bg-white pl-11 pr-10 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500"
        />
        {query ? (
          <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Effacer">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </label>

      {/* Fil du lieu : Tozeur › Nefta › Secteur 1 */}
      {governorate ? (
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <MapPin className="h-4 w-4 text-violet-500" />
          <button type="button" onClick={() => reset("gov")} className="rounded-lg px-1.5 py-0.5 font-semibold text-violet-700 hover:bg-violet-50">
            Toute la Tunisie
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <button type="button" onClick={() => reset("del")} className="rounded-lg px-1.5 py-0.5 font-semibold text-violet-700 hover:bg-violet-50">
            {governorate}
          </button>
          {delegation ? (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <button type="button" onClick={() => reset("zone")} className="rounded-lg px-1.5 py-0.5 font-semibold text-violet-700 hover:bg-violet-50">
                {delegation}
              </button>
            </>
          ) : null}
          {zoneId ? (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <span className="px-1.5 font-semibold text-slate-900">{zoneId === NO_ZONE ? "Sans secteur" : zoneById.get(zoneId)?.name}</span>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2">
        {!governorate && governorates.length ? (
          <ChipRow label="Gouvern.">
            {governorates.map(([name, count]) => (
              <Chip key={name} count={count} onClick={() => setGovernorate(name)}>
                {name}
              </Chip>
            ))}
          </ChipRow>
        ) : null}
        {governorate && !delegation && delegations.length ? (
          <ChipRow label="Délégation">
            {delegations.map(([name, count]) => (
              <Chip key={name} count={count} onClick={() => setDelegation(name)}>
                {name}
              </Chip>
            ))}
          </ChipRow>
        ) : null}
        {governorate && sectorCounts.length > 1 ? (
          <ChipRow label="Secteur">
            {sectorCounts.map(([id, count]) => (
              <Chip key={id} count={count} active={zoneId === id} onClick={() => setZoneId(zoneId === id ? null : id)}>
                {id === NO_ZONE ? "Sans secteur" : zoneById.get(id)?.name || "Secteur"}
              </Chip>
            ))}
          </ChipRow>
        ) : null}
        {types.length > 1 || type ? (
          <ChipRow label="Type">
            {types.map(([value, count]) => {
              const info = customerType(value)
              const Icon = CUSTOMER_TYPE_ICONS[info.icon]
              return (
                <Chip key={value} count={count} active={type === value} onClick={() => setType(type === value ? null : value)}>
                  <Icon className="h-4 w-4" style={{ color: type === value ? undefined : info.color }} />
                  {info.plural}
                </Chip>
              )
            })}
          </ChipRow>
        ) : null}
      </div>

      {searching && (governorate || type) ? (
        <p className="text-xs text-slate-500">
          Recherche dans tous les clients (filtres ignorés){hiddenByFilters > 0 ? ` · ${hiddenByFilters} hors du lieu choisi` : ""}.
        </p>
      ) : null}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {results.slice(0, limit).map((customer) => {
          const info = customerType(customer.category)
          const Icon = CUSTOMER_TYPE_ICONS[info.icon]
          const place = placeOf(customer)
          const open = openByCustomer?.get(customer.id) ?? 0
          const selected = customer.id === selectedId
          const meters = distanceTo(position, customer)
          const health = healthOf?.(customer) ?? null
          return (
            <li key={customer.id}>
              <button
                type="button"
                onClick={() => onSelect(customer)}
                className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition ${selected ? "bg-violet-50" : "hover:bg-slate-50"}`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: info.color }}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-slate-900">{customer.name}</span>
                    {customer.nickname ? <span className="truncate text-sm text-slate-500">« {customer.nickname} »</span> : null}
                  </span>
                  {health && health.level !== "ok" ? (
                    <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: HEALTH_COLORS[health.level] }}>
                      <span className="h-2 w-2 rounded-full" style={{ background: HEALTH_COLORS[health.level] }} />
                      {health.title}
                    </span>
                  ) : null}
                  <span className="block truncate text-xs text-slate-500">
                    {open > 0 ? <span className="font-semibold text-rose-700 sm:hidden">Doit {tnd(open)} · </span> : null}
                    {[info.label, place.delegation || customer.city, place.zone?.name, customer.phone].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {meters != null ? (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${meters <= 300 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {formatDistance(meters)}
                  </span>
                ) : null}
                {customer.local ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">À envoyer</span> : null}
                {open > 0 ? <span className="hidden shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 sm:inline">Doit {tnd(open)}</span> : null}
              </button>
            </li>
          )
        })}
        {!results.length ? <li className="px-4 py-6 text-center text-sm text-slate-500">Aucun client ne correspond.</li> : null}
        {results.length > limit ? (
          <li className="px-4 py-2.5 text-center text-xs text-slate-500">
            {results.length - limit} autre(s) : précisez la recherche ou le lieu.
          </li>
        ) : null}
      </ul>

      {onAdd ? (
        // Toujours visible : collé en bas de la fenêtre qui défile, même avec une longue liste.
        <div className={stickyAdd ? "sticky bottom-0 -mx-4 -mb-4 bg-gradient-to-t from-slate-50 via-slate-50 to-slate-50/0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3" : ""}>
          <button
            type="button"
            onClick={() => onAdd({ name: query.trim(), governorate, delegation, zoneId: zoneId && zoneId !== NO_ZONE ? zoneId : null })}
            className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold ${
              stickyAdd ? "bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700" : "border-2 border-dashed border-violet-200 text-violet-700 hover:border-violet-400 hover:bg-violet-50"
            }`}
          >
            <Plus className="h-4 w-4" /> Nouveau client{query.trim() ? ` « ${query.trim()} »` : ""}
          </button>
        </div>
      ) : null}
    </div>
  )
}
