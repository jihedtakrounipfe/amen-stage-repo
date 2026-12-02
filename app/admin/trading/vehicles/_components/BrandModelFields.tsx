"use client"

import { useEffect, useMemo, useState } from "react"
import { CreatableCombobox } from "./CreatableCombobox"
import {
  ensureBrandInCatalog,
  ensureModelInCatalog,
} from "@/app/actions/vehicle-catalog"

type BrandModelFieldsProps = {
  brands: string[]
  modelsByBrand: Record<string, string[]>
  defaultBrand?: string
  defaultModel?: string
  brandRequired?: boolean
  modelRequired?: boolean
}

export function BrandModelFields({
  brands: initialBrands,
  modelsByBrand: initialModelsByBrand,
  defaultBrand = "",
  defaultModel = "",
  brandRequired = true,
  modelRequired = true,
}: BrandModelFieldsProps) {
  const [brands, setBrands] = useState(initialBrands)
  const [modelsByBrand, setModelsByBrand] = useState(initialModelsByBrand)
  const [brand, setBrand] = useState(defaultBrand)
  const [model, setModel] = useState(defaultModel)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setBrands(initialBrands)
    setModelsByBrand(initialModelsByBrand)
  }, [initialBrands, initialModelsByBrand])

  // Notifie VehicleFormWithVersion (écoute input/change sur name=brand|model)
  useEffect(() => {
    const brandInput = document.querySelector('input[name="brand"]') as HTMLInputElement | null
    const modelInput = document.querySelector('input[name="model"]') as HTMLInputElement | null
    brandInput?.dispatchEvent(new Event("change", { bubbles: true }))
    modelInput?.dispatchEvent(new Event("input", { bubbles: true }))
  }, [brand, model])

  const modelOptions = useMemo(() => {
    if (!brand) {
      return [...new Set(Object.values(modelsByBrand).flat())].sort((a, b) =>
        a.localeCompare(b, "fr")
      )
    }
    const key = brand.toLowerCase()
    return modelsByBrand[key] || []
  }, [brand, modelsByBrand])

  const handleBrandChange = (next: string) => {
    setError(null)
    setBrand(next)
    // Si le modèle n'appartient plus à la marque, on le vide
    const key = next.toLowerCase()
    const allowed = modelsByBrand[key] || []
    if (model && !allowed.some((m) => m.toLowerCase() === model.toLowerCase())) {
      setModel("")
    }
  }

  const handleCreateBrand = async (name: string) => {
    setError(null)
    const result = await ensureBrandInCatalog(name)
    if (!result.success || !result.data) {
      setError(result.error || "Impossible d'ajouter la marque")
      throw new Error(result.error)
    }
    const label = result.data.name
    setBrands((prev) =>
      prev.some((b) => b.toLowerCase() === label.toLowerCase())
        ? prev
        : [...prev, label].sort((a, b) => a.localeCompare(b, "fr"))
    )
    if (!modelsByBrand[label.toLowerCase()]) {
      setModelsByBrand((prev) => ({ ...prev, [label.toLowerCase()]: [] }))
    }
    return label
  }

  const handleCreateModel = async (name: string) => {
    setError(null)
    if (!brand.trim()) {
      setError("Choisissez d'abord une marque")
      throw new Error("Marque requise")
    }
    const result = await ensureModelInCatalog(brand, name)
    if (!result.success || !result.data) {
      setError(result.error || "Impossible d'ajouter le modèle")
      throw new Error(result.error)
    }
    const brandLabel = result.data.brand.name
    const modelLabel = result.data.model.name
    const key = brandLabel.toLowerCase()

    setBrands((prev) =>
      prev.some((b) => b.toLowerCase() === key)
        ? prev
        : [...prev, brandLabel].sort((a, b) => a.localeCompare(b, "fr"))
    )
    setModelsByBrand((prev) => {
      const current = prev[key] || []
      if (current.some((m) => m.toLowerCase() === modelLabel.toLowerCase())) {
        return prev
      }
      return {
        ...prev,
        [key]: [...current, modelLabel].sort((a, b) => a.localeCompare(b, "fr")),
      }
    })
    setBrand(brandLabel)
    return modelLabel
  }

  return (
    <>
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          Marque {brandRequired && <span className="text-red-500">*</span>}
        </label>
        <CreatableCombobox
          name="brand"
          options={brands}
          value={brand}
          onChange={handleBrandChange}
          placeholder="Rechercher ou ajouter une marque..."
          searchPlaceholder="Taper une marque..."
          required={brandRequired}
          allowCreate
          onCreate={handleCreateBrand}
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          Modèle {modelRequired && <span className="text-red-500">*</span>}
        </label>
        <CreatableCombobox
          name="model"
          options={modelOptions}
          value={model}
          onChange={(next) => {
            setError(null)
            setModel(next)
          }}
          placeholder={
            brand
              ? "Rechercher ou ajouter un modèle..."
              : "Choisissez d'abord une marque..."
          }
          searchPlaceholder="Taper un modèle..."
          required={modelRequired}
          disabled={!brand}
          allowCreate={!!brand}
          onCreate={handleCreateModel}
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Si la marque ou le modèle n’existe pas, tapez-le puis cliquez sur Ajouter.
        </p>
      </div>

      {error && (
        <p className="md:col-span-2 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </>
  )
}
