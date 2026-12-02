"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Camera, Check, Crosshair, Loader2, X } from "lucide-react"
import { CUSTOMER_TYPES } from "@/lib/ops/customer-types"
import { GOVERNORATES, delegationsOf, fold, personName } from "@/lib/ops/tunisia"
import { TypeAhead } from "./place-select"
import type { PickerCustomer, PickerPlace, PickerZone } from "./customer-picker"
import { enqueueCustomer, flushQueue, type StoredPhoto } from "./offline-store"
import { compressImage, getPosition, newId, type Position } from "./field-utils"

const PHOTO_SLOTS = [
  { kind: "FACADE", label: "Façade" },
  { kind: "PATENTE", label: "Patente" },
  { kind: "RNE", label: "RNE" },
  { kind: "CIN_RECTO", label: "CIN recto" },
  { kind: "CIN_VERSO", label: "CIN verso" },
] as const

const input =
  "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-[15px] text-slate-900 ring-1 ring-inset ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500"

function Label({ text, children, hint }: { text: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-600">{text}</span>
      {children}
      {hint ? <span className="block text-[11px] text-slate-400">{hint}</span> : null}
    </label>
  )
}

/**
 * Ajout d'un client par le vendeur, sur place : nom, type, lieu (gouvernorat → délégation → secteur),
 * position GPS et photos des pièces. Marche sans réseau ; le dossier est marqué « à compléter »
 * pour que l'administration vérifie les pièces et saisisse le reste au bureau.
 */
export function NewCustomerSheet({
  zones,
  knownDelegations = [],
  prefill,
  editing,
  onClose,
  onCreated,
}: {
  zones: PickerZone[]
  knownDelegations?: Array<string | null | undefined>
  prefill?: Partial<PickerPlace & { name: string }>
  /** Fiche existante à corriger (en ligne) : mêmes champs, enregistrés sur le serveur. */
  editing?: PickerCustomer
  onClose: () => void
  onCreated: (customer: PickerCustomer) => void
}) {
  const [mounted, setMounted] = useState(false)
  const [category, setCategory] = useState(editing?.category || "EPICERIE")
  const [governorate, setGovernorate] = useState(editing?.governorate || prefill?.governorate || "")
  const [delegation, setDelegation] = useState(editing?.delegation || prefill?.delegation || "")
  const [zoneId, setZoneId] = useState(editing?.zoneId || prefill?.zoneId || "")
  const [position, setPosition] = useState<Position | null>(null)
  const [locating, setLocating] = useState(false)
  const [photos, setPhotos] = useState<Record<string, { blob: Blob; url: string }>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const locate = async () => {
    setLocating(true)
    setPosition(await getPosition())
    setLocating(false)
  }

  useEffect(() => {
    setMounted(true)
    // En modification, la position enregistrée est gardée : on ne la reprend que sur demande, devant le commerce.
    if (!editing) locate()
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = ""
    }
  }, [])

  useEffect(() => () => Object.values(photos).forEach((photo) => URL.revokeObjectURL(photo.url)), [photos])

  const delegations = useMemo(() => delegationsOf(governorate, knownDelegations), [governorate, knownDelegations])
  const sectors = zones.filter(
    (zone) =>
      (!governorate || !zone.governorate || fold(zone.governorate) === fold(governorate)) &&
      (!delegation || !zone.delegation || fold(zone.delegation) === fold(delegation)),
  )

  async function addPhoto(kind: string, file: File | undefined) {
    if (!file) return
    const blob = await compressImage(file)
    setPhotos((current) => {
      if (current[kind]) URL.revokeObjectURL(current[kind].url)
      return { ...current, [kind]: { blob, url: URL.createObjectURL(blob) } }
    })
  }

  async function saveEdit(data: FormData) {
    if (!editing) return
    if (!navigator.onLine) {
      setError("Pas de réseau : la modification d’une fiche se fait en ligne. Réessayez dès que le réseau revient.")
      setSaving(false)
      return
    }
    const body = new FormData()
    body.append("id", editing.id)
    for (const key of ["name", "nickname", "managerName", "phone", "cin", "taxId", "rne", "address"]) body.append(key, String(data.get(key) || "").trim())
    body.append("category", category)
    body.append("governorate", governorate)
    body.append("delegation", delegation)
    body.append("zoneId", zoneId)
    if (position) {
      body.append("gpsUpdate", "1")
      body.append("lat", String(position.lat))
      body.append("lng", String(position.lng))
    }
    for (const [kind, photo] of Object.entries(photos)) body.append(`photo_${kind}`, new File([photo.blob], `${kind.toLowerCase()}.jpg`, { type: photo.blob.type || "image/jpeg" }))
    try {
      const response = await fetch("/api/ops/field-customer/update", { method: "POST", body })
      const result = (await response.json().catch(() => ({ ok: false, error: "Réponse illisible" }))) as { ok: boolean; error?: string; customer?: PickerCustomer }
      if (!result.ok || !result.customer) throw new Error(result.error || "Enregistrement refusé")
      onCreated(result.customer)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible")
      setSaving(false)
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get("name") || "").trim()
    if (!name) {
      setError("Le nom du commerce est obligatoire.")
      return
    }
    setSaving(true)
    setError(null)
    if (editing) return saveEdit(data)
    const fields: Record<string, string> = {}
    for (const key of ["name", "nickname", "managerName", "phone", "cin", "taxId", "rne", "address"]) {
      const value = String(data.get(key) || "").trim()
      if (value) fields[key] = value
    }
    fields.category = category
    if (governorate) fields.governorate = governorate
    if (delegation) fields.delegation = delegation
    if (zoneId) fields.zoneId = zoneId
    if (position) {
      fields.lat = String(position.lat)
      fields.lng = String(position.lng)
      fields.gpsAccuracy = String(position.accuracy)
    }
    const id = newId("c")
    const stored: StoredPhoto[] = Object.entries(photos).map(([kind, photo]) => ({ kind, blob: photo.blob }))
    const listed: PickerCustomer = {
      id,
      name,
      city: delegation || null,
      category,
      phone: fields.phone ?? null,
      nickname: fields.nickname ?? null,
      firstName: null,
      lastName: fields.managerName ?? null,
      taxId: fields.taxId ?? null,
      cin: fields.cin ?? null,
      governorate: governorate || null,
      delegation: delegation || null,
      zoneId: zoneId || null,
      lat: position?.lat ?? null,
      lng: position?.lng ?? null,
      profileStatus: "A_COMPLETER",
      local: true,
    }
    try {
      await enqueueCustomer({ id, at: Date.now(), fields, photoKinds: Object.keys(photos) }, stored, listed)
      flushQueue().catch(() => undefined)
      onCreated(listed)
    } catch {
      setError("Impossible de garder le client dans le téléphone. Réessayez.")
      setSaving(false)
    }
  }

  if (!mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? "Modifier le client" : "Nouveau client"}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-slate-50 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{editing ? "Modifier le client" : "Nouveau client"}</h2>
            <p className="text-xs text-slate-500">
              {editing ? "Corrigez ce qui a changé. Le crédit et le délai de paiement se règlent au bureau." : "Marche sans réseau. L’administration complétera le dossier."}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form ref={formRef} onSubmit={submit} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Type de commerce */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">Type de commerce</p>
            <div className="flex flex-wrap gap-1.5">
              {CUSTOMER_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setCategory(type.value)}
                  className={`min-h-9 rounded-full px-3 text-sm font-medium transition ${
                    category === type.value ? "text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"
                  }`}
                  style={category === type.value ? { background: type.color } : undefined}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Label text="Nom du commerce *">
              <input name="name" required defaultValue={editing?.name || prefill?.name || ""} className={input} placeholder="Épicerie Ben Salah" />
            </Label>
            <Label text="Surnom sur le terrain">
              <input name="nickname" defaultValue={editing?.nickname || ""} className={input} placeholder="Hamma l’épicier" />
            </Label>
            <Label text="Nom et prénom du gérant">
              <input name="managerName" defaultValue={personName(editing)} className={input} autoComplete="off" placeholder="Mohamed Ben Salah" />
            </Label>
            <Label text="Téléphone">
              <input name="phone" inputMode="tel" defaultValue={editing?.phone || ""} className={input} placeholder="98 123 456" />
            </Label>
            <Label text="CIN">
              <input name="cin" inputMode="numeric" maxLength={8} defaultValue={editing?.cin || ""} className={input} placeholder="8 chiffres" />
            </Label>
            <Label text="Matricule fiscal" hint="Si connu. Sinon, la photo de la patente suffit.">
              <input name="taxId" defaultValue={editing?.taxId || ""} className={input} placeholder="1234567/A/A/M/000" />
            </Label>
            <Label text="N° RNE">
              <input name="rne" defaultValue={editing?.rne || ""} className={input} />
            </Label>
          </div>

          {/* Lieu */}
          <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-xs font-semibold text-slate-600">Lieu</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Label text="Gouvernorat">
                <TypeAhead
                  options={GOVERNORATES}
                  value={governorate}
                  onChange={(next) => {
                    if (next === governorate) return
                    setGovernorate(next)
                    setDelegation("")
                    setZoneId("")
                  }}
                  className={input}
                  placeholder="Tapez : sfax…"
                />
              </Label>
              <Label text="Délégation">
                <TypeAhead options={delegations} value={delegation} onChange={setDelegation} strict={false} className={input} placeholder="Rechercher…" />
              </Label>
              <Label text="Secteur">
                <select value={zoneId} onChange={(event) => setZoneId(event.target.value)} className={input}>
                  <option value="">Sans secteur</option>
                  {sectors.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </Label>
            </div>
            <Label text="Adresse ou repère">
              <input name="address" defaultValue={editing?.address || ""} className={input} placeholder="En face de la mosquée, rue …" />
            </Label>
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
              <Crosshair className={`h-5 w-5 ${position ? "text-emerald-600" : "text-slate-400"}`} />
              <p className="flex-1 text-sm text-slate-700">
                {locating
                  ? "Recherche de la position…"
                  : position
                    ? `Position prise (± ${position.accuracy} m)${editing ? " : elle remplacera l’ancienne" : ""}`
                    : editing
                      ? editing.lat != null
                        ? "Position déjà enregistrée. Devant le commerce ? Mettez-la à jour."
                        : "Pas encore de position : prenez-la devant le commerce."
                      : "Position non disponible — autorisez la localisation"}
              </p>
              <button type="button" onClick={locate} disabled={locating} className="text-sm font-semibold text-violet-700 disabled:opacity-50">
                {position ? "Reprendre" : editing ? "Prendre ici" : "Réessayer"}
              </button>
            </div>
          </div>

          {/* Photos */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">Photos des pièces</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {PHOTO_SLOTS.map((slot) => {
                const photo = photos[slot.kind]
                return (
                  <label
                    key={slot.kind}
                    className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl bg-white text-center ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
                  >
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo.url} alt={slot.label} className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <Camera className="h-6 w-6 text-slate-400" />
                    )}
                    <span
                      className={`relative z-10 rounded-full px-2 py-0.5 text-[11px] font-semibold ${photo ? "bg-emerald-600 text-white" : "text-slate-600"}`}
                    >
                      {photo ? <Check className="mr-0.5 inline h-3 w-3" /> : null}
                      {slot.label}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(event) => addPhoto(slot.kind, event.target.files?.[0])}
                    />
                  </label>
                )
              })}
            </div>
          </div>

          {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p> : null}
        </form>

        <div className="border-t border-slate-200 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={saving}
            onClick={() => formRef.current?.requestSubmit()}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 text-base font-bold text-white shadow-sm hover:bg-violet-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
            {editing ? "Enregistrer les modifications" : "Enregistrer le client"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
