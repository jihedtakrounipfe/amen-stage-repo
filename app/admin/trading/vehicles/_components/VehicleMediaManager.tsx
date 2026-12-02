"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import {
  Upload,
  Trash2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Star,
} from "lucide-react"
import {
  uploadVehicleMedia,
  deleteVehicleMedia,
  reorderVehicleMedia,
  setPrimaryMedia,
} from "@/app/actions/vehicle"
import {
  uploadVersionMedia,
  deleteVersionMedia,
  reorderVersionMedia,
  setPrimaryVersionMedia,
} from "@/app/actions/vehicle-version"
import {
  MediaItem,
  parseMediaItems,
  sortMediaByOrder,
  ensurePrimaryMedia,
} from "@/lib/vehicle-helpers"

interface VehicleMediaManagerProps {
  /** Médias du véhicule (occasion) */
  vehicleId?: string
  /** Médias d'une version (neuf) — obligatoire pour gérer les photos neuf */
  versionId?: string
  currentMedia?: MediaItem[] | any
  /** Si true, bloque toute édition tant qu'aucune version n'est fournie */
  requireVersion?: boolean
  /** Si false, pas de choix d'image catalogue (réservé à la version principale) */
  allowCatalogPrimary?: boolean
  /** Notifie le parent (liste des versions) sans forcer un refresh manuel */
  onMediaChange?: (media: MediaItem[]) => void
  /** Stockage Blob Amen Cars vs Tritonis */
  businessUnit?: "TRADING" | "AMEN"
}

export function VehicleMediaManager({
  vehicleId,
  versionId,
  currentMedia,
  requireVersion = false,
  allowCatalogPrimary = true,
  onMediaChange,
  businessUnit = "TRADING",
}: VehicleMediaManagerProps) {
  const persistTarget = versionId ? "version" : vehicleId ? "vehicle" : "local"
  const canEdit =
    !requireVersion || !!versionId || persistTarget === "local"

  const [media, setMedia] = useState<MediaItem[]>(() => {
    if (!currentMedia) return []
    return ensurePrimaryMedia(sortMediaByOrder(parseMediaItems(currentMedia)))
  })
  const [isUploading, setIsUploading] = useState(false)
  const [isReordering, setIsReordering] = useState(false)
  const [error, setError] = useState<string>("")
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  // Recharger uniquement quand on change de version / véhicule (pas à chaque render)
  useEffect(() => {
    setMedia(
      currentMedia
        ? ensurePrimaryMedia(sortMediaByOrder(parseMediaItems(currentMedia)))
        : []
    )
    setError("")
    // eslint-disable-next-line react-hooks/exhaustive-deps -- volontairement lié à l'identité cible
  }, [versionId, vehicleId])

  const sortedMedia = sortMediaByOrder(media)

  const updateHiddenField = (updatedMedia: MediaItem[]) => {
    const hiddenInput = document.getElementById(
      "vehicleMediaData"
    ) as HTMLInputElement
    if (hiddenInput) {
      hiddenInput.value = JSON.stringify(updatedMedia)
    }
  }

  const applyMedia = (updated: MediaItem[]) => {
    const normalized = ensurePrimaryMedia(sortMediaByOrder(updated))
    setMedia(normalized)
    updateHiddenField(normalized)
    onMediaChange?.(normalized)
    return normalized
  }

  if (requireVersion && !versionId) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-slate-600 dark:bg-slate-800/50">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Choisissez d’abord une version pour ajouter, réordonner ou supprimer des photos.
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Chaque version a sa propre galerie. Sans photos, une version secondaire hérite de la version principale.
        </p>
      </div>
    )
  }

  const persistOrder = async (ordered: MediaItem[]) => {
    if (persistTarget === "local") return
    setIsReordering(true)
    try {
      const result =
        persistTarget === "version"
          ? await reorderVersionMedia(
              versionId!,
              ordered.map((m) => m.id)
            )
          : await reorderVehicleMedia(
              vehicleId!,
              ordered.map((m) => m.id)
            )
      if (!result.success) {
        setError(result.error || "Erreur lors de la réorganisation")
      }
      // Pas de refresh forcé : l'UI est déjà à jour via applyMedia
    } catch (err: any) {
      setError(err.message || "Erreur lors de la réorganisation")
    } finally {
      setIsReordering(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    setIsUploading(true)
    setError("")

    try {
      for (const file of files) {
        const formData = new FormData()
        formData.append("file", file)
        formData.append(
          "type",
          file.type.startsWith("video/") ? "video" : "image"
        )

        let result: { success: boolean; media?: MediaItem; error?: string }

        if (persistTarget === "version") {
          formData.append("versionId", versionId!)
          result = await uploadVersionMedia(formData)
        } else if (persistTarget === "vehicle") {
          formData.append("vehicleId", vehicleId!)
          result = await uploadVehicleMedia(formData)
        } else {
          formData.append("vehicleId", "")
          formData.append("businessUnit", businessUnit)
          result = await uploadVehicleMedia(formData)
        }

        if (result.success && result.media) {
          setMedia((prev) => {
            const nextItem: MediaItem = {
              ...result.media!,
              isPrimary:
                result.media!.type === "image" &&
                !prev.some((m) => m.type === "image"),
            }
            const updated = ensurePrimaryMedia([...prev, nextItem])
            updateHiddenField(updated)
            onMediaChange?.(updated)
            return updated
          })
        } else {
          setError(result.error || "Erreur lors de l'upload")
        }
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'upload")
    } finally {
      setIsUploading(false)
      e.target.value = ""
    }
  }

  const handleDelete = async (mediaId: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce média ?")) return

    // Mise à jour immédiate de l'UI
    const optimistic = media.filter((m) => m.id !== mediaId)

    if (persistTarget === "version") {
      const result = await deleteVersionMedia(versionId!, mediaId)
      if (result.success) {
        applyMedia(("media" in result && result.media) ? result.media : optimistic)
      } else {
        setError(result.error || "Erreur lors de la suppression")
      }
      return
    }

    if (persistTarget === "vehicle") {
      const result = await deleteVehicleMedia(vehicleId!, mediaId)
      if (result.success) {
        applyMedia(optimistic)
      } else {
        setError(result.error || "Erreur lors de la suppression")
      }
      return
    }

    applyMedia(optimistic)
  }

  const handleSetPrimary = async (mediaId: string) => {
    const target = media.find((m) => m.id === mediaId)
    if (!target || target.type !== "image") {
      setError("Seule une image peut être définie comme principale pour le catalogue")
      return
    }

    const optimistic = media.map((m) => ({ ...m, isPrimary: m.id === mediaId }))

    if (persistTarget === "version") {
      const result = await setPrimaryVersionMedia(versionId!, mediaId)
      if (result.success) {
        applyMedia(optimistic)
      }
      return
    }

    if (persistTarget === "vehicle") {
      const result = await setPrimaryMedia(vehicleId!, mediaId)
      if (result.success) {
        applyMedia(optimistic)
      }
      return
    }

    applyMedia(optimistic)
  }

  const handleReorder = async (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= sortedMedia.length ||
      toIndex >= sortedMedia.length
    ) {
      return
    }

    const next = [...sortedMedia]
    const [removed] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, removed)
    const reordered = next.map((m, i) => ({ ...m, order: i }))

    applyMedia(reordered)
    await persistOrder(reordered)
  }

  return (
    <div className="space-y-4">
      <label
        className={`block rounded-lg border-2 border-dashed border-slate-300 p-6 transition-colors dark:border-slate-600 ${
          isUploading || !canEdit
            ? "cursor-not-allowed opacity-60"
            : "cursor-pointer hover:border-[#3E4E6F] dark:hover:border-[#5A6A8F]"
        }`}
      >
        <div className="pointer-events-none text-center">
          <Upload className="mx-auto mb-4 h-12 w-12 text-slate-400 dark:text-slate-500" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Cliquez pour ajouter des images ou vidéos
          </span>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Images: JPG, PNG, WEBP (max 5 MB) | Vidéos: MP4, MOV (max 100 MB)
          </p>
        </div>
        <input
          type="file"
          multiple
          accept="image/*,video/*"
          onChange={handleFileChange}
          className="sr-only"
          disabled={isUploading || !canEdit}
        />
      </label>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {(isUploading || isReordering) && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
          <p className="text-sm text-blue-600 dark:text-blue-400">
            {isUploading ? "Upload en cours..." : "Enregistrement de l'ordre..."}
          </p>
        </div>
      )}

      {sortedMedia.length > 0 && (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {allowCatalogPrimary ? (
              <>
                <strong>Principale</strong> (étoile) = photo du catalogue.
                Changez l’ordre avec les flèches ou glissez-déposez.
              </>
            ) : (
              <>
                Photos de cette version uniquement. La photo du catalogue se
                choisit sur la <strong>version principale</strong>.
              </>
            )}
          </p>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {sortedMedia.map((item, index) => (
              <div
                key={item.id}
                className={`relative overflow-hidden rounded-lg border-2 bg-white dark:bg-slate-800 ${
                  allowCatalogPrimary && item.isPrimary
                    ? "border-amber-400 ring-2 ring-amber-400/20"
                    : "border-slate-200 dark:border-slate-700"
                } ${dragIndex === index ? "opacity-60" : ""}`}
                draggable={!isReordering}
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDragEnd={() => setDragIndex(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragIndex !== null && dragIndex !== index) {
                    void handleReorder(dragIndex, index)
                  }
                  setDragIndex(null)
                }}
              >
                <div className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  <GripVertical className="h-3 w-3 opacity-80" />
                  {index + 1}
                </div>

                <div className="relative aspect-square bg-slate-100 dark:bg-slate-800">
                  {item.type === "image" ? (
                    <Image
                      src={item.url}
                      alt={item.caption || "Média"}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <video
                      src={item.url}
                      poster={item.thumbnail}
                      className="h-full w-full object-cover"
                      controls
                    />
                  )}

                  {allowCatalogPrimary && item.isPrimary && (
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-amber-500 px-2 py-1 text-xs font-semibold text-white">
                      <Star className="h-3 w-3 fill-current" />
                      Catalogue
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-slate-200 p-2 dark:border-slate-700">
                  <button
                    type="button"
                    disabled={index === 0 || isReordering}
                    onClick={() => void handleReorder(index, index - 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                    title="Avant"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {item.type === "image" && allowCatalogPrimary ? (
                    <button
                      type="button"
                      disabled={isReordering}
                      onClick={() => void handleSetPrimary(item.id)}
                      className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition ${
                        item.isPrimary
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                          : "border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                      }`}
                      title="Photo affichée sur le catalogue"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${item.isPrimary ? "fill-amber-500" : ""}`}
                      />
                      {item.isPrimary ? "Choisie" : "Choisir"}
                    </button>
                  ) : item.type === "image" ? (
                    <span className="text-[10px] text-slate-400">—</span>
                  ) : (
                    <span className="text-[10px] text-slate-400">Vidéo</span>
                  )}

                  <button
                    type="button"
                    disabled={index === sortedMedia.length - 1 || isReordering}
                    onClick={() => void handleReorder(index, index + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                    title="Après"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    disabled={isReordering}
                    onClick={() => void handleDelete(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 text-red-600 transition hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/30"
                    title="Supprimer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <input
        type="hidden"
        name="media"
        value={JSON.stringify(sortedMedia)}
        id="vehicleMediaData"
      />
    </div>
  )
}
