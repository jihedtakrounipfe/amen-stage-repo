"use client"

import { useMemo } from "react"
import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import * as L from "leaflet"

function pin(color: string, size = 16) {
  return L.divIcon({
    className: "",
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:999px;background:${color};border:2.5px solid white;box-shadow:0 1px 5px rgba(15,23,42,.35)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

const ICONS = {
  tour: pin("#7c3aed"),
  visited: pin("#10b981"),
  due: pin("#0ea5e9"),
  demo: pin("#94a3b8"),
  checkin: pin("#f59e0b", 11),
  far: pin("#e11d48", 11),
}

export type TourMapStop = {
  id: string
  label: string
  lat: number
  lng: number
  note?: string | null
  kind?: keyof typeof ICONS
}

/**
 * Carte des tournées : arrêts prévus, passages faits, et positions réelles du vendeur au pointage.
 * Un trait rouge relie un pointage fait loin du client à l'adresse du client.
 */
export function TourMap({
  stops,
  links = [],
  path = [],
  height = 440,
}: {
  stops: TourMapStop[]
  links?: Array<{ id: string; from: [number, number]; to: [number, number]; far: boolean }>
  path?: Array<[number, number]>
  height?: number
}) {
  const usable = stops.filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
  const bounds = useMemo(() => {
    if (!usable.length) return null
    return L.latLngBounds(usable.map((stop) => [stop.lat, stop.lng] as [number, number])).pad(0.15)
  }, [usable])

  if (!bounds) {
    return (
      <div className="flex items-center justify-center bg-slate-50 px-6 text-center text-sm text-slate-500" style={{ height }}>
        Aucun point à afficher. Ajoutez la position GPS de vos clients ou démarrez une tournée.
      </div>
    )
  }

  return (
    <MapContainer bounds={bounds} style={{ height, width: "100%" }} scrollWheelZoom={false}>
      <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {path.length > 1 ? <Polyline positions={path} pathOptions={{ color: "#7c3aed", weight: 3, opacity: 0.55 }} /> : null}
      {links.map((link) => (
        <Polyline
          key={link.id}
          positions={[link.from, link.to]}
          pathOptions={{ color: link.far ? "#e11d48" : "#10b981", weight: 2, dashArray: link.far ? "6 6" : undefined }}
        />
      ))}
      {usable.map((stop) => (
        <Marker key={stop.id} position={[stop.lat, stop.lng]} icon={ICONS[stop.kind || "tour"]}>
          <Popup>
            <strong>{stop.label}</strong>
            {stop.note ? <div>{stop.note}</div> : null}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
