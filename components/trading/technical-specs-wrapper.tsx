'use client'

import { TechnicalSpecsCard } from "./technical-specs-card"
import { useVehicleVersion } from "./vehicle-version-context"
import { useTranslations } from "next-intl"

interface TechnicalSpecsWrapperProps {
  vehicleBrand: string
  vehicleModel: string
  vehicleYear: number
  vehicleMileage?: number | null
  vehicleColor?: string | null
  vehicleFuelType?: string | null
  vehicleTransmission?: string | null
  locale: string
  isEligibleFCR: boolean
  isEligibleFamilyProgram: boolean
}

export function TechnicalSpecsWrapper({
  vehicleBrand,
  vehicleModel,
  vehicleYear,
  vehicleMileage,
  vehicleColor,
  vehicleFuelType,
  vehicleTransmission,
  locale,
  isEligibleFCR,
  isEligibleFamilyProgram,
}: TechnicalSpecsWrapperProps) {
  const { selectedVersionTechInfo, selectedVersion } = useVehicleVersion()
  
  // Utiliser l'année de la version sélectionnée si disponible, sinon utiliser l'année par défaut
  const displayYear = (selectedVersion?.year ?? null) || vehicleYear

  return (
    <TechnicalSpecsCard
      technicalInfo={selectedVersionTechInfo}
      vehicleBrand={vehicleBrand}
      vehicleModel={vehicleModel}
      vehicleYear={displayYear}
      vehicleMileage={vehicleMileage}
      vehicleColor={vehicleColor}
      vehicleFuelType={vehicleFuelType}
      vehicleTransmission={vehicleTransmission}
      locale={locale}
      isEligibleFCR={isEligibleFCR}
      isEligibleFamilyProgram={isEligibleFamilyProgram}
    />
  )
}
