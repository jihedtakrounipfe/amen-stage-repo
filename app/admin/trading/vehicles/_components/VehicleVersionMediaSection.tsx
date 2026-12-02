"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Plus, Star } from "lucide-react"
import { VehicleMediaManager } from "./VehicleMediaManager"
import { MediaItem, parseMediaItems } from "@/lib/vehicle-helpers"
import { setVehiclePrimaryVersion } from "@/app/actions/vehicle"
import { useRouter } from "next/navigation"

type VersionOption = {
  id: string
  version: string
  images?: any
}

type VehicleVersionMediaSectionProps = {
  vehicleId: string
  versions: VersionOption[]
  defaultVersionId?: string | null
  brand?: string
  model?: string
  createVersionHref?: string
}

export function VehicleVersionMediaSection({
  vehicleId,
  versions: initialVersions,
  defaultVersionId,
  brand,
  model,
  createVersionHref,
}: VehicleVersionMediaSectionProps) {
  const router = useRouter()
  const [versions, setVersions] = useState(initialVersions)
  const [primaryVersionId, setPrimaryVersionId] = useState(defaultVersionId || "")
  const [savingPrimary, setSavingPrimary] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const initialId =
    (defaultVersionId && versions.some((v) => v.id === defaultVersionId)
      ? defaultVersionId
      : null) ||
    versions[0]?.id ||
    ""

  const [selectedVersionId, setSelectedVersionId] = useState(initialId)

  const selectedVersion = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) || null,
    [versions, selectedVersionId]
  )

  const currentMedia: MediaItem[] = useMemo(
    () => (selectedVersion ? parseMediaItems(selectedVersion.images) : []),
    [selectedVersion]
  )

  const newVersionUrl =
    createVersionHref ||
    `/admin/trading/vehicles/versions/new?brand=${encodeURIComponent(brand || "")}&model=${encodeURIComponent(model || "")}`

  const handleMediaChange = (nextMedia: MediaItem[]) => {
    if (!selectedVersionId) return
    setVersions((prev) =>
      prev.map((v) =>
        v.id === selectedVersionId ? { ...v, images: nextMedia } : v
      )
    )
  }

  const handleSetPrimary = async () => {
    if (!selectedVersionId) return
    setSavingPrimary(true)
    setMessage(null)
    try {
      const result = await setVehiclePrimaryVersion(vehicleId, selectedVersionId)
      if (result.success) {
        setPrimaryVersionId(selectedVersionId)
        // Aligne aussi le champ hidden du formulaire principal
        const hidden = document.getElementById(
          "vehicleVersionId"
        ) as HTMLInputElement | null
        if (hidden) hidden.value = selectedVersionId
        setMessage("Version principale mise à jour.")
        router.refresh()
      } else {
        setMessage(result.error || "Impossible de définir la version principale")
      }
    } finally {
      setSavingPrimary(false)
    }
  }

  const isSelectedPrimary = !!selectedVersionId && selectedVersionId === primaryVersionId

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-2">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
            Version pour les photos <span className="text-red-500">*</span>
          </label>
          <select
            value={selectedVersionId}
            onChange={(e) => setSelectedVersionId(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none focus:border-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
          >
            <option value="">Sélectionner une version…</option>
            {versions.map((v) => {
              const count = parseMediaItems(v.images).length
              const isPrimary = v.id === primaryVersionId
              return (
                <option key={v.id} value={v.id}>
                  {v.version}
                  {isPrimary ? " ★ principale" : ""}
                  {count > 0 ? ` (${count} photo(s))` : " (sans photo)"}
                </option>
              )
            })}
          </select>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gérez les photos de la version choisie. La photo du catalogue se
            définit uniquement sur la <strong>version principale</strong> (étoile
            « Choisir »).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedVersionId && (
            <button
              type="button"
              disabled={savingPrimary || isSelectedPrimary}
              onClick={() => void handleSetPrimary()}
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium transition ${
                isSelectedPrimary
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                  : "border border-amber-400 text-amber-800 hover:bg-amber-50 dark:border-amber-500 dark:text-amber-200 dark:hover:bg-amber-900/20"
              } disabled:cursor-not-allowed disabled:opacity-70`}
            >
              <Star
                className={`h-4 w-4 ${isSelectedPrimary ? "fill-amber-500" : ""}`}
              />
              {isSelectedPrimary
                ? "Version principale"
                : savingPrimary
                  ? "Enregistrement…"
                  : "Définir comme principale"}
            </button>
          )}
          <Link
            href={newVersionUrl}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-[#3E4E6F] px-4 text-sm font-medium text-[#3E4E6F] hover:bg-[#3E4E6F]/5 dark:border-[#8A9AC0] dark:text-[#8A9AC0]"
          >
            <Plus className="h-4 w-4" />
            Nouvelle version
          </Link>
        </div>
      </div>

      {message && (
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
      )}

      <VehicleMediaManager
        key={selectedVersionId || "none"}
        versionId={selectedVersionId || undefined}
        currentMedia={currentMedia}
        requireVersion
        allowCatalogPrimary={isSelectedPrimary}
        onMediaChange={handleMediaChange}
      />
    </div>
  )
}
