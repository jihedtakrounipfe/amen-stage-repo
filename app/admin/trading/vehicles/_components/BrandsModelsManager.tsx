"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Pencil, Trash2, RefreshCw, ChevronDown, ChevronRight } from "lucide-react"
import {
  createVehicleBrand,
  createVehicleModel,
  renameVehicleBrand,
  renameVehicleModel,
  deleteVehicleBrand,
  deleteVehicleModel,
  syncVehicleCatalogFromExisting,
} from "@/app/actions/vehicle-catalog"

type CatalogModel = {
  id: string
  name: string
  isActive: boolean
  vehicleCount: number
  versionCount: number
}

type CatalogBrand = {
  id: string
  name: string
  isActive: boolean
  models: CatalogModel[]
}

export function BrandsModelsManager({ initialBrands }: { initialBrands: CatalogBrand[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [newBrand, setNewBrand] = useState("")
  const [newModelByBrand, setNewModelByBrand] = useState<Record<string, string>>({})
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null)
  const [editingModelId, setEditingModelId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = () => {
    startTransition(() => router.refresh())
  }

  const handleSync = async () => {
    setError(null)
    setMessage(null)
    try {
      const result = await syncVehicleCatalogFromExisting()
      setMessage(
        `Synchronisation terminée : ${result.brandsCreated} marque(s) et ${result.modelsCreated} modèle(s) ajouté(s).`
      )
      refresh()
    } catch {
      setError("Une erreur est survenue")
    }
  }

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newBrand.trim()
    if (!name) return
    setError(null)
    const result = await createVehicleBrand(name)
    if (!result.success) {
      setError(result.error || "Erreur")
      return
    }
    setNewBrand("")
    setMessage(`Marque « ${name} » ajoutée.`)
    refresh()
  }

  const handleCreateModel = async (brandId: string) => {
    const name = (newModelByBrand[brandId] || "").trim()
    if (!name) return
    setError(null)
    const result = await createVehicleModel(brandId, name)
    if (!result.success) {
      setError(result.error || "Erreur")
      return
    }
    setNewModelByBrand((prev) => ({ ...prev, [brandId]: "" }))
    setExpanded((prev) => ({ ...prev, [brandId]: true }))
    setMessage(`Modèle « ${name} » ajouté.`)
    refresh()
  }

  return (
    <div className="space-y-6">
      {(error || message) && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            error
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-200"
              : "border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-900/20 dark:text-green-200"
          }`}
        >
          {error || message}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={handleSync}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
          Importer depuis véhicules / versions
        </button>
      </div>

      <form
        onSubmit={handleCreateBrand}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Nouvelle marque
          </label>
          <input
            value={newBrand}
            onChange={(e) => setNewBrand(e.target.value)}
            placeholder="Ex: Toyota"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] px-5 text-sm font-semibold text-white shadow-lg"
        >
          <Plus className="h-4 w-4" />
          Ajouter la marque
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        {initialBrands.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Aucune marque pour l’instant. Ajoutez-en une ci-dessus, ou importez depuis les véhicules existants.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {initialBrands.map((brand) => {
              const isOpen = expanded[brand.id] ?? true
              return (
                <li key={brand.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [brand.id]: !isOpen }))
                      }
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>

                    {editingBrandId === brand.id ? (
                      <form
                        className="flex flex-1 flex-wrap items-center gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault()
                          const result = await renameVehicleBrand(brand.id, editValue)
                          if (!result.success) {
                            setError(result.error || "Erreur")
                            return
                          }
                          setEditingBrandId(null)
                          setMessage("Marque renommée (véhicules et versions mis à jour).")
                          refresh()
                        }}
                      >
                        <input
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="h-9 min-w-[160px] flex-1 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-600 dark:bg-slate-700"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#3E4E6F] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Enregistrer
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBrandId(null)}
                          className="rounded-lg px-3 py-1.5 text-xs text-slate-600"
                        >
                          Annuler
                        </button>
                      </form>
                    ) : (
                      <>
                        <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {brand.name}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          {brand.models.length} modèle{brand.models.length !== 1 ? "s" : ""}
                        </span>
                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            title="Renommer"
                            onClick={() => {
                              setEditingBrandId(brand.id)
                              setEditValue(brand.name)
                            }}
                            className="rounded p-2 text-slate-500 hover:text-[#3E4E6F]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Supprimer"
                            onClick={async () => {
                              if (!confirm(`Supprimer la marque « ${brand.name} » ?`)) return
                              const result = await deleteVehicleBrand(brand.id)
                              if (!result.success) {
                                setError(result.error || "Erreur")
                                return
                              }
                              setMessage("Marque supprimée.")
                              refresh()
                            }}
                            className="rounded p-2 text-slate-500 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {isOpen && (
                    <div className="mt-4 space-y-3 border-l-2 border-slate-200 pl-6 dark:border-slate-600">
                      {brand.models.map((model) => (
                        <div
                          key={model.id}
                          className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900/40"
                        >
                          {editingModelId === model.id ? (
                            <form
                              className="flex flex-1 flex-wrap items-center gap-2"
                              onSubmit={async (e) => {
                                e.preventDefault()
                                const result = await renameVehicleModel(model.id, editValue)
                                if (!result.success) {
                                  setError(result.error || "Erreur")
                                  return
                                }
                                setEditingModelId(null)
                                setMessage("Modèle renommé (véhicules et versions mis à jour).")
                                refresh()
                              }}
                            >
                              <input
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                className="h-9 min-w-[140px] flex-1 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-600 dark:bg-slate-700"
                                autoFocus
                              />
                              <button
                                type="submit"
                                className="rounded-lg bg-[#3E4E6F] px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Enregistrer
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingModelId(null)}
                                className="rounded-lg px-3 py-1.5 text-xs text-slate-600"
                              >
                                Annuler
                              </button>
                            </form>
                          ) : (
                            <>
                              <span className="font-medium text-slate-800 dark:text-slate-100">
                                {model.name}
                              </span>
                              <span className="text-xs text-slate-500">
                                {model.vehicleCount} véhicule(s) · {model.versionCount} version(s)
                              </span>
                              <div className="ml-auto flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingModelId(model.id)
                                    setEditValue(model.name)
                                  }}
                                  className="rounded p-1.5 text-slate-500 hover:text-[#3E4E6F]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!confirm(`Supprimer le modèle « ${model.name} » ?`)) return
                                    const result = await deleteVehicleModel(model.id)
                                    if (!result.success) {
                                      setError(result.error || "Erreur")
                                      return
                                    }
                                    setMessage("Modèle supprimé.")
                                    refresh()
                                  }}
                                  className="rounded p-1.5 text-slate-500 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          value={newModelByBrand[brand.id] || ""}
                          onChange={(e) =>
                            setNewModelByBrand((prev) => ({
                              ...prev,
                              [brand.id]: e.target.value,
                            }))
                          }
                          placeholder={`Nouveau modèle pour ${brand.name}`}
                          className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-600 dark:bg-slate-700"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault()
                              handleCreateModel(brand.id)
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleCreateModel(brand.id)}
                          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#3E4E6F]/30 bg-[#3E4E6F]/10 px-4 text-sm font-semibold text-[#3E4E6F] hover:bg-[#3E4E6F]/20 dark:text-[#8A9AC0]"
                        >
                          <Plus className="h-4 w-4" />
                          Ajouter modèle
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
