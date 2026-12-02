'use client'

import { createContext, useContext, useState, ReactNode, useMemo } from 'react'
import { VehicleVersionData, TechnicalInfo } from "@/lib/vehicle-helpers"

function deepMergeWithPriority(priority: any, fallback: any): any {
  if (!priority) return fallback || {}
  if (!fallback) return priority || {}

  const result = { ...fallback }

  Object.keys(priority).forEach(key => {
    if (priority[key] !== null && priority[key] !== undefined) {
      if (typeof priority[key] === 'object' && !Array.isArray(priority[key]) &&
          typeof fallback[key] === 'object' && !Array.isArray(fallback[key])) {
        result[key] = deepMergeWithPriority(priority[key], fallback[key])
      } else {
        result[key] = priority[key]
      }
    }
  })

  return result
}

interface VehicleVersionContextType {
  selectedVersionId: string | null
  setSelectedVersionId: (versionId: string | null) => void
  selectedVersionTechInfo: TechnicalInfo
  selectedVersion: VehicleVersionData | null
  versions: VehicleVersionData[]
  primaryVersionId: string | null
}

const VehicleVersionContext = createContext<VehicleVersionContextType | undefined>(undefined)

export function VehicleVersionProvider({
  children,
  versions,
  defaultTechnicalInfo,
  primaryVersionId = null,
}: {
  children: ReactNode
  versions: VehicleVersionData[]
  defaultTechnicalInfo: TechnicalInfo
  /** Version liée au véhicule (= version principale pour héritage des photos) */
  primaryVersionId?: string | null
}) {
  const initialId =
    (primaryVersionId && versions.some((v) => v.id === primaryVersionId)
      ? primaryVersionId
      : null) ||
    (versions.length > 0 ? versions[0].id : null)

  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(initialId)

  const selectedVersion =
    versions.find((v) => v.id === selectedVersionId) || versions[0] || null

  const selectedVersionTechInfo = useMemo(() => {
    if (selectedVersion && selectedVersion.technicalInfo) {
      const versionTechInfo = selectedVersion.technicalInfo as Partial<TechnicalInfo>
      return deepMergeWithPriority(versionTechInfo, defaultTechnicalInfo) as TechnicalInfo
    }
    return defaultTechnicalInfo
  }, [selectedVersion, defaultTechnicalInfo])

  const resolvedPrimaryId =
    (primaryVersionId && versions.some((v) => v.id === primaryVersionId)
      ? primaryVersionId
      : null) ||
    versions.find((v) => (v.images?.length ?? 0) > 0)?.id ||
    versions[0]?.id ||
    null

  return (
    <VehicleVersionContext.Provider
      value={{
        selectedVersionId,
        setSelectedVersionId,
        selectedVersionTechInfo,
        selectedVersion,
        versions,
        primaryVersionId: resolvedPrimaryId,
      }}
    >
      {children}
    </VehicleVersionContext.Provider>
  )
}

export function useVehicleVersion() {
  const context = useContext(VehicleVersionContext)
  if (context === undefined) {
    throw new Error('useVehicleVersion must be used within a VehicleVersionProvider')
  }
  return context
}
