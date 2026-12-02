'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Ship } from "lucide-react"
import { VehicleVersionData, TechnicalInfo, PricingInfo, calculatePricing, getPriceRangeFromVersions, isPriceRange } from "@/lib/vehicle-helpers"
import { formatUsdAsClientCurrency } from "@/lib/money"
import type { SupportedCurrency } from "@/lib/currency"
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp-messages"
import { TRADING_WHATSAPP } from "@/lib/trading-contact"

interface PricingCardWithVersionsProps {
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
  selectedVersionId?: string | null
  onVersionChange?: (versionId: string | null) => void
  sold?: boolean
  showPrices?: boolean
}

export function PricingCardWithVersions({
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
  selectedVersionId: externalSelectedVersionId,
  onVersionChange,
  sold = false,
  showPrices = false,
}: PricingCardWithVersionsProps) {
  const [internalSelectedVersionId, setInternalSelectedVersionId] = useState<string | null>(
    versions.length > 0 ? versions[0].id : null
  )
  
  // Utiliser la version externe si fournie, sinon utiliser l'état interne
  const selectedVersionId = externalSelectedVersionId !== undefined ? externalSelectedVersionId : internalSelectedVersionId
  
  const handleVersionChange = (versionId: string | null) => {
    if (onVersionChange) {
      onVersionChange(versionId)
    } else {
      setInternalSelectedVersionId(versionId)
    }
  }

  // Si pas de versions, utiliser les prix par défaut
  const selectedVersion = versions.find(v => v.id === selectedVersionId) || versions[0]

  let displayPrice = defaultPrice
  let fobPrice = defaultFobPrice
  let cifPrice = defaultCifPrice
  let versionPricing: ReturnType<typeof calculatePricing> | null = null
  let availableColors: string[] = []
  let versionTechInfo: Partial<TechnicalInfo> | undefined = undefined

  if (selectedVersion) {
    const versionPricingInfoRaw = selectedVersion.pricingInfo as Partial<PricingInfo> | undefined
    versionPricing = calculatePricing(versionPricingInfoRaw || { exwPrice: selectedVersion.basePrice })
    displayPrice = versionPricing.cifPrice || selectedVersion.basePrice
    fobPrice = versionPricing.fobPrice || selectedVersion.basePrice * 0.88
    cifPrice = versionPricing.cifPrice || selectedVersion.basePrice

    versionTechInfo = selectedVersion.technicalInfo as Partial<TechnicalInfo> | undefined
    availableColors = versionTechInfo?.body?.availableColors || []
  } else {
    fobPrice = defaultFobPrice
    cifPrice = defaultCifPrice
    displayPrice = defaultPrice
  }

  // Utiliser pricingInfo pour les frais tunisiens si disponible, sinon utiliser versionPricing
  const effectivePricingInfo = selectedVersion && versionPricing ? versionPricing : pricingInfo

  // Palette de couleurs avec codes hex
  const colorMap: Record<string, string> = {
    'Blanc': '#FFFFFF',
    'Noir': '#000000',
    'Gris': '#808080',
    'Argent': '#C0C0C0',
    'Rouge': '#CC0000',
    'Bleu': '#0066CC',
    'Vert': '#00CC00',
    'Jaune': '#FFCC00',
    'Orange': '#FF6600',
    'Marron': '#8B4513',
    'Beige': '#F5F5DC',
    'Bordeaux': '#800020',
    'Violet': '#800080',
    'Rose': '#FFC0CB',
    'Or': '#FFD700',
    'Cuivre': '#B87333',
    'Bronze': '#CD7F32',
  }

  const vehicleSubject = `${vehicleBrand} ${vehicleModel}`

  const whatsappHref = buildWhatsAppUrl(
    TRADING_WHATSAPP,
    buildWhatsAppMessage({
      site: "trading",
      locale,
      pathname: `/trading/vehicles/${vehicleId}`,
      pageKind: "vehicle",
      itemId: vehicleId,
      pageUrl,
      subject: vehicleSubject,
      versionLabel: selectedVersion?.version,
    }),
  )

  const priceRange = versions.length >= 2 ? getPriceRangeFromVersions(versions) : null
  const showRangeHeader =
    showPrices &&
    !!priceRange &&
    (isPriceRange(priceRange.fobMin, priceRange.fobMax) ||
      isPriceRange(priceRange.cifMin, priceRange.cifMax))

  const formatAmount = (amount: number) =>
    formatUsdAsClientCurrency({
      amountUsd: Math.round(amount),
      targetCurrency: effectiveTargetCurrency,
      locale,
      usdToTargetRate,
    })

  const formatMaybeRange = (min: number, max: number) =>
    isPriceRange(min, max)
      ? `${formatAmount(min)} – ${formatAmount(max)}`
      : formatAmount(min || max)

  return (
    <Card className="relative overflow-hidden border-2 border-gold/50 bg-trading-bg-card shadow-xl">
      <CardHeader className="pb-3 relative z-10">
        {/* Pas de h3 : les titres trading forcent Playfair (chiffres old-style désalignés). */}
        <p className="text-xl md:text-2xl font-semibold tracking-tight text-trading-text-dark [font-family:Inter,system-ui,sans-serif] [font-variant-numeric:lining-nums]">
          {!showPrices
            ? "Prix sur devis"
            : selectedVersion
              ? `Prix — ${selectedVersion.version}`
              : vehicleCondition === 'neuf' || vehicleCondition === 'neuve'
                ? 'Prix à partir de'
                : 'Prix'}
        </p>
        {showRangeHeader && priceRange ? (
          <p className="mt-1 text-sm text-trading-text-light">
            Fourchette versions : FOB {formatMaybeRange(priceRange.fobMin, priceRange.fobMax)} · CIF{" "}
            {formatMaybeRange(priceRange.cifMin, priceRange.cifMax)}
          </p>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4 relative z-10">
        {/* Sélection de versions - pour véhicules neufs */}
        {(vehicleCondition === 'neuf' || vehicleCondition === 'neuve') && versions.length > 0 && (
          <div className="mb-4 pb-4 border-b border-gold/20">
            <p className="text-sm text-trading-text-light mb-3">
              • {versions.length} version{versions.length > 1 ? 's' : ''} disponible{versions.length > 1 ? 's' : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              {versions.map((version) => {
                const isSelected = version.id === selectedVersionId
                return (
                  <button
                    key={version.id}
                    type="button"
                    onClick={() => handleVersionChange(version.id)}
                    className={`
                      min-w-[7.5rem] rounded-lg px-3 py-2 text-left transition-all duration-200
                      ${isSelected
                        ? 'border-2 border-[var(--trading-text-dark)] bg-[var(--trading-text-dark)] text-[var(--trading-bg)] shadow-md'
                        : 'border border-hairline bg-trading-bg-soft text-trading-text-dark hover:border-gold/50'
                      }
                    `}
                  >
                    <span className="block text-sm font-semibold leading-tight">
                      {version.version}
                      {version.year ? ` (${version.year})` : ""}
                    </span>
                    {showPrices ? (
                      <span className={`mt-1 block text-xs ${isSelected ? "text-[var(--trading-on-primary)]/90" : "text-trading-text-light"}`}>
                        {formatAmount((() => {
                          const pricing = calculatePricing(
                            (version.pricingInfo as Partial<PricingInfo> | undefined) || {
                              exwPrice: version.basePrice,
                            },
                          )
                          return pricing.cifPrice || version.basePrice
                        })())}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {!showPrices ? (
          <div className="space-y-2">
            <p className="text-2xl font-semibold text-trading-text-dark">Prix sur devis</p>
            <p className="text-sm text-trading-text-light">
              Demandez une offre via WhatsApp — aucun tarif affiché sur cette fiche.
            </p>
          </div>
        ) : (
          <>
            {/* Prix principal */}
            <div>
              <div className="text-4xl md:text-5xl font-bold text-trading-text-dark mb-2">
                {formatAmount(displayPrice)}
              </div>
              {effectiveTargetCurrency !== "TND" && effectiveTndCurrency === "TND" && (
                <p className="text-sm text-trading-text-light">
                  ≈{" "}
                  {formatUsdAsClientCurrency({
                    amountUsd: displayPrice,
                    targetCurrency: "TND",
                    locale,
                    usdToTargetRate: usdToTndRate,
                  })}
                </p>
              )}
            </div>

            {/* Prix FOB et CIF */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-lg text-trading-text-light">
                <Ship className="h-5 w-5 text-gold" />
                <span className="font-medium">
                  FOB: <span className="font-bold text-trading-text-dark">
                    {formatAmount(fobPrice)}
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-lg text-trading-text-light">
                <Ship className="h-5 w-5 text-gold" />
                <span className="font-medium">
                  CIF Port de Rades: <span className="font-bold text-trading-text-dark">
                    {formatAmount(cifPrice)}
                  </span>
                </span>
              </div>
            </div>
            {effectiveTargetCurrency !== "TND" && effectiveTndCurrency === "TND" && (
              <p className="text-sm text-trading-text-light">
                ≈{" "}
                {formatUsdAsClientCurrency({
                  amountUsd: Math.round(cifPrice),
                  targetCurrency: "TND",
                  locale,
                  usdToTargetRate: usdToTndRate,
                })}
              </p>
            )}

            {/* Estimation frais tunisiens par régime */}
            {locale === 'tn' && effectivePricingInfo?.tunisianFeesByRegime && (() => {
              const regimes = effectivePricingInfo.tunisianFeesByRegime
              const hasRegimeEstimates = 
                (regimes.fcrRs?.totalCostTND && regimes.fcrRs?.totalCostTND > 0 && regimes.fcrRs?.showToClient) ||
                (regimes.fcrTun?.totalCostTND && regimes.fcrTun?.totalCostTND > 0 && regimes.fcrTun?.showToClient) ||
                (regimes.treEvPhev?.totalCostTND && regimes.treEvPhev?.totalCostTND > 0 && regimes.treEvPhev?.showToClient)
              
              if (!hasRegimeEstimates) return null

              const tndToUsdRate = usdToTndRate > 0 ? 1 / usdToTndRate : 0

              return (
                <div className="mt-4 pt-4 border-t border-gold/20">
                  <p className="text-xs text-trading-text-light mb-3 font-semibold">Estimation des frais tunisiens par régime :</p>
                  <div className="space-y-3 text-xs">
                    {regimes.fcrRs?.totalCostTND && regimes.fcrRs.totalCostTND > 0 && regimes.fcrRs.showToClient && (
                      <div className="p-2 bg-gold/5 rounded border border-gold/20">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-trading-text-dark font-semibold">FCR RD:</span>
                          <span className="text-gold font-bold">
                            {formatUsdAsClientCurrency({
                              amountUsd: regimes.fcrRs.totalCostTND * tndToUsdRate,
                              targetCurrency: effectiveTargetCurrency,
                              locale,
                              usdToTargetRate,
                            })}
                          </span>
                        </div>
                        <p className="text-trading-text-light text-[10px]">Inclut dédouanement, homologation, TVA</p>
                      </div>
                    )}
                    {regimes.fcrTun?.totalCostTND && regimes.fcrTun.totalCostTND > 0 && regimes.fcrTun.showToClient && (
                      <div className="p-2 bg-gold/5 rounded border border-gold/20">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-trading-text-dark font-semibold">FCR TU:</span>
                          <span className="text-gold font-bold">
                            {formatUsdAsClientCurrency({
                              amountUsd: regimes.fcrTun.totalCostTND * tndToUsdRate,
                              targetCurrency: effectiveTargetCurrency,
                              locale,
                              usdToTargetRate,
                            })}
                          </span>
                        </div>
                        <p className="text-trading-text-light text-[10px]">Inclut dédouanement, homologation, TVA</p>
                      </div>
                    )}
                    {regimes.treEvPhev?.totalCostTND && regimes.treEvPhev.totalCostTND > 0 && regimes.treEvPhev.showToClient && (
                      <div className="p-2 bg-gold/5 rounded border border-gold/20">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-trading-text-dark font-semibold">5PHEV & EV:</span>
                          <span className="text-gold font-bold">
                            {formatUsdAsClientCurrency({
                              amountUsd: regimes.treEvPhev.totalCostTND * tndToUsdRate,
                              targetCurrency: effectiveTargetCurrency,
                              locale,
                              usdToTargetRate,
                            })}
                          </span>
                        </div>
                        <p className="text-trading-text-light text-[10px]">Inclut dédouanement, homologation, TVA</p>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-trading-text-light italic mt-2">* Estimation à titre indicatif. Ces frais ne sont pas inclus dans le prix CIF.</p>
                </div>
              )
            })()}
          </>
        )}

        {/* Couleurs disponibles */}
        {availableColors.length > 0 && (
          <div className="pt-4 border-t border-gold/20">
            <p className="text-sm text-trading-text-light mb-3 font-semibold">Couleurs disponibles :</p>
            <div className="flex flex-wrap gap-2">
              {availableColors.map((color) => {
                const colorHex = colorMap[color] || '#808080'
                const isLightColor = color === 'Blanc' || color === 'Beige' || color === 'Jaune' || color === 'Or'
                return (
                  <div
                    key={color}
                    className="flex flex-col items-center gap-1"
                  >
                    <div
                      className="w-10 h-10 rounded-full border-2 border-gold/30 shadow-sm"
                      style={{ backgroundColor: colorHex }}
                      title={color}
                    />
                    <span className={`text-[10px] ${isLightColor ? 'text-trading-text-dark' : 'text-trading-text-light'}`}>
                      {color}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Note sur le prix CIF */}
        {showPrices ? (
          <p className="text-sm text-trading-text-light italic mt-2">
            Prix CIF incluant transport maritime et assurance. Ne comprend pas les frais de dédouanement, d&apos;homologation et TVA en Tunisie.
          </p>
        ) : null}

        {/* Bouton WhatsApp */}
        {sold ? (
          <Button size="lg" variant="luxuryMuted" className="w-full text-lg font-semibold py-6" disabled>
            Vendu
          </Button>
        ) : (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="block">
            <Button
              size="lg"
              className="w-full border border-[#128C7E] !bg-[#25D366] py-6 text-lg font-semibold !text-white shadow-md hover:!bg-[#128C7E]"
            >
              Discuter via WhatsApp
            </Button>
          </a>
        )}
      </CardContent>
    </Card>
  )
}
