"use client"

import { useEffect, useState, useTransition } from "react"
import { quickOpenPointAction } from "@/app/actions/ops"
import { Field, fieldClass } from "./form"
import { CustomerTypeOptions } from "./customer-type"

type TourOption = { id: string; name: string }

export function OpenPointForm({ tours }: { tours: TourOption[] }) {
  const [pending, startTransition] = useTransition()
  const [lat, setLat] = useState("")
  const [lng, setLng] = useState("")
  const [gps, setGps] = useState<"idle" | "ok" | "fail">("idle")
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!navigator.geolocation) {
      setGps("fail")
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6))
        setLng(pos.coords.longitude.toFixed(6))
        setGps("ok")
      },
      () => setGps("fail"),
      { enableHighAccuracy: true, timeout: 6000 },
    )
  }, [])

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const formData = new FormData(form)
    startTransition(async () => {
      const result = (await quickOpenPointAction(formData)) as { ok: true; id: string } | { ok: false; error: string }
      if ("error" in result) {
        setMsg(result.error)
      } else {
        setMsg("Point créé")
        form.reset()
      }
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Field label="Nom du point">
        <input name="name" required className={fieldClass} placeholder="Épicerie …" autoFocus />
      </Field>
      <Field label="Téléphone"><input name="phone" className={fieldClass} inputMode="tel" /></Field>
      <Field label="Ville"><input name="city" className={fieldClass} placeholder="Gafsa / Tozeur / Métlaoui…" /></Field>
      <Field label="Catégorie">
        <select name="category" defaultValue="EPICERIE" className={fieldClass}>
          <CustomerTypeOptions />
        </select>
      </Field>
      <Field label="Fréquence visite">
        <select name="visitEveryDays" defaultValue="7" className={fieldClass}>
          <option value="3">2× / semaine</option>
          <option value="7">1× / semaine</option>
          <option value="14">1× / 2 semaines</option>
          <option value="30">1× / mois</option>
        </select>
      </Field>
      <Field label="Lier à la tournée du jour">
        <select name="tourId" className={fieldClass}>
          <option value="">Sans tournée</option>
          {tours.map((tour) => (
            <option key={tour.id} value={tour.id}>{tour.name}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`GPS lat ${gps === "ok" ? "✓" : gps === "fail" ? "(saisie)" : "…"}`}>
          <input name="lat" value={lat} onChange={(e) => setLat(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="GPS lng">
          <input name="lng" value={lng} onChange={(e) => setLng(e.target.value)} className={fieldClass} />
        </Field>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
      >
        {pending ? "Création…" : "Créer et marquer présent"}
      </button>
      {msg ? <p className="text-xs text-[#475569]">{msg}</p> : null}
    </form>
  )
}
