"use client"

import { useState } from "react"
import { LocateFixed } from "lucide-react"
import { fieldClass } from "./form"

/** Latitude / longitude avec un bouton « Ma position » (GPS du téléphone). */
export function GpsFields({ lat, lng }: { lat?: number | null; lng?: number | null }) {
  const [latValue, setLat] = useState(lat != null ? String(lat) : "")
  const [lngValue, setLng] = useState(lng != null ? String(lng) : "")
  const [state, setState] = useState<"idle" | "busy" | "ok" | "fail">("idle")

  function locate() {
    if (!navigator.geolocation) {
      setState("fail")
      return
    }
    setState("busy")
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6))
        setLng(pos.coords.longitude.toFixed(6))
        setState("ok")
      },
      () => setState("fail"),
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  return (
    <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-inset ring-slate-200">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-slate-700">Position GPS</p>
        <button
          type="button"
          onClick={locate}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50"
        >
          <LocateFixed className="h-4 w-4" />
          {state === "busy" ? "Localisation…" : "Ma position"}
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <input name="lat" value={latValue} onChange={(event) => setLat(event.target.value)} placeholder="Latitude" inputMode="decimal" className={fieldClass} />
        <input name="lng" value={lngValue} onChange={(event) => setLng(event.target.value)} placeholder="Longitude" inputMode="decimal" className={fieldClass} />
      </div>
      {state === "fail" ? <p className="mt-2 text-xs text-rose-600">GPS indisponible : autorisez la localisation ou saisissez les coordonnées.</p> : null}
      {state === "ok" ? <p className="mt-2 text-xs text-emerald-700">Position enregistrée dans le formulaire.</p> : null}
    </div>
  )
}
