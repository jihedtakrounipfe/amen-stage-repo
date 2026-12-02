"use client"

import { useEffect } from "react"
import * as L from "leaflet"
import { MapContainer, TileLayer, useMap } from "react-leaflet"
import { GLOBAL_SOURCING_HUBS } from "@/lib/shop-sourcing-origins"
import "leaflet/dist/leaflet.css"

function GlobalNetworkLayer() {
  const map = useMap()

  useEffect(() => {
    const icon = L.divIcon({
      className: "shop-sourcing-map__marker",
      html: `<span class="shop-sourcing-map__node" aria-hidden="true"><span class="shop-sourcing-map__node-pulse"></span><span class="shop-sourcing-map__node-core"></span></span>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    })

    const group = L.layerGroup(
      GLOBAL_SOURCING_HUBS.map((hub) =>
        L.marker([hub.lat, hub.lng], { icon, interactive: false })
      )
    )

    group.addTo(map)
    return () => {
      map.removeLayer(group)
    }
  }, [map])

  return null
}

export function ShopSourcingWorldMap({
  badge,
  foot,
}: {
  badge: string
  foot: string
}) {
  return (
    <div className="shop-sourcing-map" aria-label={badge}>
      <div className="shop-sourcing-map__badge">{badge}</div>

      <MapContainer
        center={[20, 10]}
        zoom={2}
        minZoom={2}
        maxZoom={4}
        scrollWheelZoom={false}
        zoomControl={false}
        className="shop-sourcing-map__canvas"
      >
        <TileLayer
          attribution="&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GlobalNetworkLayer />
      </MapContainer>

      <p className="shop-sourcing-map__foot">{foot}</p>
    </div>
  )
}
