'use client'

import { useState, useEffect } from 'react'
import { VersionSelector } from './VersionSelector'
import { VehicleVersionData } from '@/lib/vehicle-helpers'

interface VehicleFormWithVersionProps {
  children: React.ReactNode
  showVersionSelector?: boolean
  requireVersion?: boolean
  initialBrand?: string
  initialModel?: string
  initialYear?: number
  initialVersionId?: string | null
  initialTechnicalInfo?: any
  initialPricingInfo?: any
  initialPrice?: number
}

export function VehicleFormWithVersion({
  children,
  showVersionSelector = true,
  requireVersion = false,
  initialBrand = '',
  initialModel = '',
  initialVersionId,
}: VehicleFormWithVersionProps) {
  const [brand, setBrand] = useState(initialBrand)
  const [model, setModel] = useState(initialModel)
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(initialVersionId || null)

  // Versions liées à la marque / modèle uniquement
  useEffect(() => {
    const brandInput = document.querySelector('input[name="brand"], select[name="brand"]') as
      | HTMLInputElement
      | HTMLSelectElement
      | null
    const modelInput = document.querySelector('input[name="model"]') as HTMLInputElement | null

    const updateFromInputs = () => {
      if (brandInput) setBrand(brandInput.value)
      if (modelInput) setModel(modelInput.value)
    }

    brandInput?.addEventListener("change", updateFromInputs)
    brandInput?.addEventListener("input", updateFromInputs)
    modelInput?.addEventListener("input", updateFromInputs)
    modelInput?.addEventListener("change", updateFromInputs)

    updateFromInputs()

    return () => {
      brandInput?.removeEventListener("change", updateFromInputs)
      brandInput?.removeEventListener("input", updateFromInputs)
      modelInput?.removeEventListener("input", updateFromInputs)
      modelInput?.removeEventListener("change", updateFromInputs)
    }
  }, [])

  const applyVersionData = (version: VehicleVersionData | null) => {
    if (!version) return

    if (version.technicalInfo) {
      const techInput = document.getElementById('vehicleTechnicalInfo') as HTMLInputElement
      if (techInput) {
        techInput.value = JSON.stringify(version.technicalInfo)
      }
    }

    if (version.pricingInfo) {
      const pricingInput = document.getElementById('vehiclePricingInfo') as HTMLInputElement
      if (pricingInput) {
        pricingInput.value = JSON.stringify(version.pricingInfo)
      }
    }

    if (version.basePrice) {
      const priceInput = document.querySelector('input[name="price"]') as HTMLInputElement
      if (priceInput) {
        priceInput.value = version.basePrice.toString()
      }
    }

    const versionInput = document.querySelector('input[name="version"]') as HTMLInputElement
    if (versionInput) {
      versionInput.value = version.version
    }
  }

  const handleVersionChange = (versionId: string | null, version: VehicleVersionData | null) => {
    setSelectedVersionId(versionId)
    applyVersionData(version)

    const versionIdInput = document.getElementById('vehicleVersionId') as HTMLInputElement
    if (versionIdInput) {
      versionIdInput.value = versionId || ''
    }
  }

  return (
    <>
      <input type="hidden" id="vehicleVersionId" name="versionId" value={selectedVersionId || ''} />

      {children}

      {showVersionSelector && (
        <div className="border-t border-slate-200 pt-6 dark:border-slate-700">
          <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
            Version principale
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Version affichée par défaut sur le site (catalogue / détail) et source des photos
            héritées par les autres versions sans galerie.
          </p>
          <VersionSelector
            brand={brand}
            model={model}
            selectedVersionId={selectedVersionId}
            onVersionChange={handleVersionChange}
            required={requireVersion}
            primaryLabel
          />
        </div>
      )}
    </>
  )
}
