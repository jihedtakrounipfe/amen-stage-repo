"use client"

import { HEALTH_COLORS, type HealthLevel } from "@/lib/ops/customer-health"
import { useMemo, useState } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MapContainer, Marker, Popup, TileLayer, CircleMarker, Tooltip } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import * as L from "leaflet"
import { CalendarClock, Navigation, Phone, Sparkles } from "lucide-react"
import { formatTnd } from "@/lib/ops/money"
import { CUSTOMER_TYPES, customerType } from "@/lib/ops/customer-types"
import { CUSTOMER_TYPE_ICONS, CustomerTypeBadge } from "./customer-type"

type Alert = { level: "info" | "warn" | "danger"; code: string; message: string; source: "regle" | "ia" }

export type MapClient = {
  id: string
  name: string
  category: string
  city: string | null
  phone: string | null
  lat: number
  lng: number
  turnoverMillimes: number
  dueMillimes: number
  salesCount: number
  lastVisitAt?: string | null
  visitEveryDays?: number
  todayMillimes?: number
  marginMillimes?: number | null
  todayMarginMillimes?: number | null
  creditLimitMillimes?: number
  alerts?: Alert[]
  nextVisitAt?: string | null
  nextVisitSource?: "ia" | "rythme"
  nextVisitReason?: string | null
  priority?: number | null
  aiSummary?: string | null
  aiComputedAt?: string | null
  /** Santé commerciale : vert à jour, orange retard ou consigne, rouge retard grave / comptant seulement, gris bloqué. */
  health?: { level: HealthLevel; title: string; lines: string[] } | null
}

export type MapStock = {
  id: string
  name: string
  kind: string
  lat: number
  lng: number
  skuCount: number
  units: number
  valueMillimes: number
}

export type MapSeller = { id: string; name: string; lat: number; lng: number; at: string; place: string; visits: number }

const SIZE = { lg: 34, md: 28, sm: 24 }
const ALERT_COLOR = { danger: "#e11d48", warn: "#f59e0b", info: "#64748b" }

/** Marqueur client : couleur et icône du type, anneau rouge s'il y a une alerte grave. */
function clientIcon(client: MapClient) {
  const type = customerType(client.category)
  const size = SIZE[type.size]
  const Icon = CUSTOMER_TYPE_ICONS[type.icon]
  const danger = (client.alerts || []).some((alert) => alert.level === "danger")
  const count = (client.alerts || []).filter((alert) => alert.level !== "info").length
  const svg = renderToStaticMarkup(<Icon color="#fff" size={Math.round(size * 0.5)} strokeWidth={2.4} />)
  // L'anneau dit la santé du client (vert, orange, rouge, gris) ; sans information, alerte grave en rouge.
  const ring = client.health ? HEALTH_COLORS[client.health.level] : danger ? "#e11d48" : "#fff"
  const badge = count
    ? `<span style="position:absolute;top:-5px;right:-5px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:${danger ? "#e11d48" : "#f59e0b"};color:#fff;font:700 10px/16px system-ui;text-align:center;border:2px solid #fff">${count}</span>`
    : ""
  return L.divIcon({
    className: "",
    html: `<span style="position:relative;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:999px;background:${type.color};border:${client.health ? 4 : 3}px solid ${ring};box-shadow:0 2px 6px rgba(15,23,42,.35)">${svg}${badge}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [size / 2, 0],
  })
}

function sellerPin(initials: string) {
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;background:linear-gradient(135deg,#0f172a,#334155);color:#fff;font:700 11px system-ui;border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,.5)">${initials}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  })
}

function initialsOf(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "V"
}

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" })
}

function dayOf(iso: string) {
  const date = new Date(iso)
  const today = new Date()
  const key = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" })
  const tomorrow = new Date(today.getTime() + 86_400_000)
  if (key(date) === key(today)) return "Aujourd’hui"
  if (key(date) === key(tomorrow)) return "Demain"
  return date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Tunis" })
}

function daysSince(iso: string | null | undefined) {
  if (!iso) return null
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
}

function isTodayIso(iso: string | null | undefined) {
  if (!iso) return false
  return dayOf(iso) === "Aujourd’hui"
}

type Filter = "ALL" | "ALERTS" | "DUE" | "VISIT_TODAY" | "STOCK" | "SELLERS" | `TYPE:${string}`

/** Infobulle au survol : l'essentiel du client sans cliquer. */
function HoverCard({ client, periodLabel }: { client: MapClient; periodLabel: string }) {
  const type = customerType(client.category)
  const alerts = (client.alerts || []).slice(0, 3)
  const showMargin = client.marginMillimes != null
  return (
    <div style={{ width: 250 }} className="font-sans">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-slate-900">{client.name}</p>
          <p className="text-[11px] font-semibold" style={{ color: type.color }}>
            {type.label}
            {client.city ? <span className="font-normal text-slate-500"> · {client.city}</span> : null}
          </p>
        </div>
        {client.priority != null && client.priority > 0 ? (
          <span className="shrink-0 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-700" title="Priorité IA">
            P{client.priority}
          </span>
        ) : null}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-slate-500">Aujourd’hui</p>
          <p className="font-bold tabular-nums text-slate-900">{formatTnd(client.todayMillimes ?? 0)}</p>
          {showMargin ? <p className="tabular-nums text-emerald-700">marge {formatTnd(client.todayMarginMillimes ?? 0)}</p> : null}
        </div>
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-slate-500">{periodLabel}</p>
          <p className="font-bold tabular-nums text-slate-900">{formatTnd(client.turnoverMillimes)}</p>
          {showMargin ? <p className="tabular-nums text-emerald-700">marge {formatTnd(client.marginMillimes ?? 0)}</p> : null}
        </div>
        <div className={`rounded-lg px-2 py-1.5 ${client.dueMillimes > 0 ? "bg-rose-50" : "bg-emerald-50"}`}>
          <p className="text-slate-500">Doit</p>
          <p className={`font-bold tabular-nums ${client.dueMillimes > 0 ? "text-rose-700" : "text-emerald-700"}`}>{formatTnd(client.dueMillimes)}</p>
        </div>
        <div className="rounded-lg bg-violet-50 px-2 py-1.5">
          <p className="text-slate-500">Prochaine visite</p>
          <p className="font-bold text-violet-700">{client.nextVisitAt ? dayOf(client.nextVisitAt) : "—"}</p>
          <p className="text-[10px] text-violet-500">{client.nextVisitSource === "ia" ? "proposée par l’IA" : "selon le rythme"}</p>
        </div>
      </div>
      {client.health && client.health.level !== "ok" ? (
        <p className="mt-2 rounded-lg px-2 py-1.5 text-[11px] font-bold" style={{ background: `${HEALTH_COLORS[client.health.level]}1a`, color: HEALTH_COLORS[client.health.level] }}>
          {client.health.title}
          {client.health.lines.length ? <span className="block font-medium text-slate-700">{client.health.lines.join(" ")}</span> : null}
        </p>
      ) : null}
      {alerts.length ? (
        <ul className="mt-2 space-y-1">
          {alerts.map((alert) => (
            <li key={`${alert.code}-${alert.message}`} className="flex items-start gap-1.5 text-[11px] leading-4 text-slate-700">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: ALERT_COLOR[alert.level] }} />
              <span>
                {alert.message}
                {alert.source === "ia" ? <span className="ml-1 font-semibold text-violet-600">IA</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export function OpsBusinessMap({
  clients,
  stocks,
  sellers = [],
  periodLabel = "Ce mois",
}: {
  clients: MapClient[]
  stocks: MapStock[]
  sellers?: MapSeller[]
  periodLabel?: string
}) {
  const [filter, setFilter] = useState<Filter>("ALL")
  const [selected, setSelected] = useState<string | null>(null)

  const visibleClients = useMemo(() => {
    if (filter === "STOCK" || filter === "SELLERS") return []
    if (filter === "DUE") return clients.filter((client) => client.dueMillimes > 0)
    if (filter === "ALERTS") return clients.filter((client) => (client.alerts || []).some((alert) => alert.level !== "info"))
    if (filter === "VISIT_TODAY") return clients.filter((client) => isTodayIso(client.nextVisitAt))
    if (filter.startsWith("TYPE:")) return clients.filter((client) => client.category === filter.slice(5))
    return clients
  }, [clients, filter])
  const visibleStocks = useMemo(() => (filter === "ALL" || filter === "STOCK" ? stocks : []), [filter, stocks])
  const visibleSellers = useMemo(() => (filter === "ALL" || filter === "SELLERS" ? sellers : []), [filter, sellers])

  const bounds = useMemo(() => {
    const points = [
      ...visibleClients.map((item) => [item.lat, item.lng] as [number, number]),
      ...visibleStocks.map((item) => [item.lat, item.lng] as [number, number]),
      ...visibleSellers.map((item) => [item.lat, item.lng] as [number, number]),
    ]
    if (!points.length) return L.latLngBounds([[33.0, 8.0], [37.3, 11.2]])
    return L.latLngBounds(points).pad(0.15)
  }, [visibleClients, visibleStocks, visibleSellers])

  const icons = useMemo(() => new Map(clients.map((client) => [client.id, clientIcon(client)])), [clients])

  const selectedClient = clients.find((client) => client.id === selected)
  const selectedStock = stocks.find((stock) => stock.id === selected)
  const selectedSeller = sellers.find((seller) => `s-${seller.id}` === selected)
  const typesPresent = CUSTOMER_TYPES.filter((type) => clients.some((client) => client.category === type.value))

  const chip = (key: Filter, label: string, count: number, color?: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setFilter(key)}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
        filter === key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {color ? <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} /> : null}
      {label}
      <span className={`rounded-full px-1.5 text-[10px] ${filter === key ? "bg-white/20" : "bg-white text-slate-500"}`}>{count}</span>
    </button>
  )

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.06]">
      <style>{`.ops-tip{padding:10px!important;border:0!important;border-radius:14px!important;box-shadow:0 10px 30px rgba(15,23,42,.18)!important}.ops-tip:before{display:none}`}</style>
      <div className="space-y-2 border-b border-slate-100 p-3">
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {chip("ALL", "Tout", clients.length + stocks.length + sellers.length)}
          {chip("ALERTS", "Avec alerte", clients.filter((c) => (c.alerts || []).some((a) => a.level !== "info")).length, "#e11d48")}
          {chip("VISIT_TODAY", "À visiter aujourd’hui", clients.filter((c) => isTodayIso(c.nextVisitAt)).length, "#7c3aed")}
          {chip("DUE", "Doivent de l’argent", clients.filter((c) => c.dueMillimes > 0).length, "#f59e0b")}
          {chip("STOCK", "Dépôts & voitures", stocks.length)}
          {chip("SELLERS", "Vendeurs", sellers.length, "#0f172a")}
        </div>
        {clients.some((client) => client.health) ? (
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-600">Anneau :</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: HEALTH_COLORS.ok }} /> à jour</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: HEALTH_COLORS.warn }} /> retard ou consigne</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: HEALTH_COLORS.danger }} /> retard grave, plafond, comptant seulement</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: HEALTH_COLORS.blocked }} /> vente bloquée</span>
          </p>
        ) : null}
        {typesPresent.length > 1 ? (
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {typesPresent.map((type) => chip(`TYPE:${type.value}`, type.plural, clients.filter((c) => c.category === type.value).length, type.color))}
          </div>
        ) : null}
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px]">
        <MapContainer key={filter} bounds={bounds} style={{ height: 600, width: "100%" }} scrollWheelZoom>
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {visibleClients.map((client) => (
            <Marker key={client.id} position={[client.lat, client.lng]} icon={icons.get(client.id)} eventHandlers={{ click: () => setSelected(client.id) }}>
              <Tooltip direction="auto" offset={[0, 0]} opacity={1} className="ops-tip">
                <HoverCard client={client} periodLabel={periodLabel} />
              </Tooltip>
            </Marker>
          ))}
          {visibleStocks.map((stock) => (
            <CircleMarker
              key={stock.id}
              center={[stock.lat, stock.lng]}
              radius={12 + Math.min(18, stock.units / 10)}
              pathOptions={{ color: stock.kind === "VAN" ? "#f59e0b" : "#0f172a", fillColor: stock.kind === "VAN" ? "#f59e0b" : "#0f172a", fillOpacity: 0.2, weight: 2 }}
              eventHandlers={{ click: () => setSelected(stock.id) }}
            >
              <Tooltip direction="top" opacity={1} className="ops-tip">
                <div className="font-sans">
                  <p className="text-[13px] font-bold text-slate-900">{stock.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {stock.units} unités · {formatTnd(stock.valueMillimes)}
                  </p>
                </div>
              </Tooltip>
            </CircleMarker>
          ))}
          {visibleSellers.map((seller) => (
            <Marker key={seller.id} position={[seller.lat, seller.lng]} icon={sellerPin(initialsOf(seller.name))} eventHandlers={{ click: () => setSelected(`s-${seller.id}`) }}>
              <Popup>
                <strong>{seller.name}</strong>
                <div>
                  {timeOf(seller.at)} · {seller.place}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        <aside className="max-h-[600px] overflow-y-auto border-t border-slate-100 p-5 lg:border-l lg:border-t-0">
          {!selectedClient && !selectedStock && !selectedSeller ? (
            <>
              <h3 className="font-semibold text-slate-900">Survolez ou touchez un point</h3>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Au survol : ventes du jour et de la période, ce que le client doit, la prochaine visite et les alertes. Touchez pour tout le détail.
              </p>
              {sellers.length ? (
                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Vendeurs aujourd’hui</p>
                  <ul className="mt-2 space-y-1">
                    {sellers.map((seller) => (
                      <li key={seller.id}>
                        <button type="button" onClick={() => setSelected(`s-${seller.id}`)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-slate-50">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">{initialsOf(seller.name)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-slate-900">{seller.name}</span>
                            <span className="block truncate text-xs text-slate-500">
                              {timeOf(seller.at)} · {seller.place}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="mt-5 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">Aucun pointage GPS de vendeur aujourd’hui.</p>
              )}
              <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-400">Types de clients</p>
              <ul className="mt-2 grid grid-cols-1 gap-1.5">
                {(typesPresent.length ? typesPresent : CUSTOMER_TYPES).map((type) => (
                  <li key={type.value}>
                    <CustomerTypeBadge value={type.value} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {selectedClient ? (
            <div className="space-y-4">
              <div>
                <CustomerTypeBadge value={selectedClient.category} />
                <h3 className="mt-2 text-lg font-bold text-slate-900">{selectedClient.name}</h3>
                <p className="text-sm text-slate-500">{selectedClient.city || "Ville non renseignée"}</p>
                {selectedClient.health && selectedClient.health.level !== "ok" ? (
                  <div className="mt-3 rounded-xl px-3 py-2.5 text-sm" style={{ background: `${HEALTH_COLORS[selectedClient.health.level]}1a`, color: HEALTH_COLORS[selectedClient.health.level] }}>
                    <p className="font-bold">⚠ {selectedClient.health.title}</p>
                    {selectedClient.health.lines.map((line) => (
                      <p key={line} className="text-slate-700">
                        {line}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
              <dl className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Aujourd’hui</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900">{formatTnd(selectedClient.todayMillimes ?? 0)}</dd>
                  {selectedClient.todayMarginMillimes != null ? <dd className="text-xs tabular-nums text-emerald-700">marge {formatTnd(selectedClient.todayMarginMillimes)}</dd> : null}
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">{periodLabel}</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900">{formatTnd(selectedClient.turnoverMillimes)}</dd>
                  {selectedClient.marginMillimes != null ? <dd className="text-xs tabular-nums text-emerald-700">marge {formatTnd(selectedClient.marginMillimes)}</dd> : null}
                </div>
                <div className={`rounded-xl p-3 ${selectedClient.dueMillimes > 0 ? "bg-rose-50" : "bg-emerald-50"}`}>
                  <dt className="text-xs text-slate-500">Doit</dt>
                  <dd className={`mt-0.5 font-bold tabular-nums ${selectedClient.dueMillimes > 0 ? "text-rose-700" : "text-emerald-700"}`}>{formatTnd(selectedClient.dueMillimes)}</dd>
                  {selectedClient.creditLimitMillimes ? <dd className="text-xs text-slate-500">plafond {formatTnd(selectedClient.creditLimitMillimes)}</dd> : null}
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Dernière visite</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">
                    {daysSince(selectedClient.lastVisitAt) == null ? "Jamais" : `Il y a ${daysSince(selectedClient.lastVisitAt)} j`}
                  </dd>
                  <dd className="text-xs text-slate-500">{selectedClient.salesCount} achat(s) sur la période</dd>
                </div>
              </dl>

              <div className="rounded-2xl bg-violet-50 p-3.5 ring-1 ring-inset ring-violet-100">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-violet-600">
                  <CalendarClock className="h-4 w-4" /> Prochaine visite
                </p>
                <p className="mt-1 text-base font-bold text-violet-900">{selectedClient.nextVisitAt ? dayOf(selectedClient.nextVisitAt) : "—"}</p>
                <p className="text-xs text-violet-700">
                  {selectedClient.nextVisitSource === "ia" ? selectedClient.nextVisitReason || "Proposée par l’IA" : `Selon le rythme de passage (tous les ${selectedClient.visitEveryDays ?? 7} j)`}
                </p>
              </div>

              {(selectedClient.alerts || []).length ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Alertes</p>
                  <ul className="mt-2 space-y-1.5">
                    {(selectedClient.alerts || []).map((alert) => (
                      <li
                        key={`${alert.code}-${alert.message}`}
                        className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${
                          alert.level === "danger" ? "bg-rose-50 text-rose-800" : alert.level === "warn" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: ALERT_COLOR[alert.level] }} />
                        <span className="flex-1">{alert.message}</span>
                        {alert.source === "ia" ? <span className="rounded bg-violet-600 px-1 text-[10px] font-bold text-white">IA</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Aucune alerte pour ce client.</p>
              )}

              {selectedClient.aiSummary ? (
                <div className="rounded-2xl bg-slate-50 p-3.5">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Sparkles className="h-4 w-4 text-violet-500" /> Analyse IA
                  </p>
                  <p className="mt-1 text-sm leading-6 text-slate-700">{selectedClient.aiSummary}</p>
                  {selectedClient.aiComputedAt ? (
                    <p className="mt-1 text-[11px] text-slate-400">Calculée le {new Date(selectedClient.aiComputedAt).toLocaleDateString("fr-FR")}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="flex gap-2">
                {selectedClient.phone ? (
                  <a href={`tel:${selectedClient.phone}`} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50">
                    <Phone className="h-4 w-4" /> Appeler
                  </a>
                ) : null}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedClient.lat},${selectedClient.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-semibold text-white hover:bg-violet-700"
                >
                  <Navigation className="h-4 w-4" /> Itinéraire
                </a>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-xs font-semibold text-slate-400 hover:text-slate-600">
                ← Retour
              </button>
            </div>
          ) : null}

          {selectedStock ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">{selectedStock.kind === "VAN" ? "Voiture" : selectedStock.kind === "SHOP" ? "Magasin" : "Dépôt"}</p>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900">{selectedStock.name}</h3>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div className="col-span-2 rounded-xl bg-violet-50 p-3">
                  <dt className="text-xs text-slate-500">Valeur au prix de revient</dt>
                  <dd className="mt-0.5 text-xl font-bold tabular-nums text-violet-700">{formatTnd(selectedStock.valueMillimes)}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Unités</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">{selectedStock.units}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Articles</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">{selectedStock.skuCount}</dd>
                </div>
              </dl>
              <button type="button" onClick={() => setSelected(null)} className="text-xs font-semibold text-slate-400 hover:text-slate-600">
                ← Retour
              </button>
            </div>
          ) : null}

          {selectedSeller ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">Vendeur</p>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900">{selectedSeller.name}</h3>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Dernier pointage</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">{timeOf(selectedSeller.at)}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Passages pointés</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">{selectedSeller.visits}</dd>
                </div>
                <div className="col-span-2 rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Chez</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{selectedSeller.place}</dd>
                </div>
              </dl>
              <button type="button" onClick={() => setSelected(null)} className="text-xs font-semibold text-slate-400 hover:text-slate-600">
                ← Retour
              </button>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
