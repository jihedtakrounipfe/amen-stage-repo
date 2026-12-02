'use client'

import { PricingCardWithVersions } from "@/components/trading/pricing-card-with-versions"
import { VehicleVersionData } from "@/lib/vehicle-helpers"
import { useVehicleVersion } from "./vehicle-version-context"
import type { SupportedCurrency } from "@/lib/currency"
import type { PricingInfo } from "@/lib/vehicle-helpers"

interface VehicleDetailClientProps {
  versions: VehicleVersionData[]
  vehicleBrand: string
  vehicleModel: string
  vehicleCondition: string
  defaultPrice: number
  defaultFobPrice: number
  defaultCifPrice: number
  locale: string
  effectiveTargetCurrency: SupportedCurrency
  effectiveTndCurrency: SupportedCurrency
  usdToTargetRate: number
  usdToTndRate: number
  vehicleId: string
  pageUrl: string
  pricingInfo?: PricingInfo
  showPricingCard?: boolean
  sold?: boolean
  showPrices?: boolean
}

export function VehicleDetailClient({
  versions,
  vehicleBrand,
  vehicleModel,
  vehicleCondition,
  defaultPrice,
  defaultFobPrice,
  defaultCifPrice,
  locale,
  effectiveTargetCurrency,
  effectiveTndCurrency,
  usdToTargetRate,
  usdToTndRate,
  vehicleId,
  pageUrl,
  pricingInfo,
  showPricingCard = true,
  sold = false,
  showPrices = false,
}: VehicleDetailClientProps) {
  const { selectedVersionId, setSelectedVersionId } = useVehicleVersion()

  if (!showPricingCard) {
    return null
  }

  return (
    <PricingCardWithVersions
      versions={versions}
      vehicleBrand={vehicleBrand}
      vehicleModel={vehicleModel}
      vehicleCondition={vehicleCondition}
      defaultPrice={defaultPrice}
      defaultFobPrice={defaultFobPrice}
      defaultCifPrice={defaultCifPrice}
      locale={locale}
      effectiveTargetCurrency={effectiveTargetCurrency}
      effectiveTndCurrency={effectiveTndCurrency}
      usdToTargetRate={usdToTargetRate}
      usdToTndRate={usdToTndRate}
      vehicleId={vehicleId}
      pageUrl={pageUrl}
      pricingInfo={pricingInfo}
      selectedVersionId={selectedVersionId}
      onVersionChange={setSelectedVersionId}
      sold={sold}
      showPrices={showPrices}
    />
  )
}
