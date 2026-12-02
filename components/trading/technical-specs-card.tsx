'use client'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle2 } from "lucide-react"
import { TechnicalInfo, formatDisplacement } from "@/lib/vehicle-helpers"
import { formatInteger } from "@/lib/money"
import { useTranslations } from "next-intl"

interface TechnicalSpecsCardProps {
  technicalInfo: TechnicalInfo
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

// Helper pour convertir TechnicalInfo moderne vers l'ancien format utilisé dans l'affichage
function convertTechInfo(techInfo: TechnicalInfo): any {
  return {
    puissance: techInfo.engine?.power ? `${techInfo.engine.power} ${typeof techInfo.engine.power === 'number' ? 'kW' : ''}` : undefined,
    couple: techInfo.engine?.torque ? `${techInfo.engine.torque} Nm` : undefined,
    cylindree: formatDisplacement(techInfo.engine?.displacement) || undefined,
    consommation: techInfo.engine?.fuelConsumption?.combined 
      ? `${techInfo.engine.fuelConsumption.combined} L/100km`
      : undefined,
    acceleration: techInfo.performance?.acceleration0to100 
      ? `${techInfo.performance.acceleration0to100} s`
      : undefined,
    vitesseMax: techInfo.performance?.topSpeed 
      ? `${techInfo.performance.topSpeed} km/h`
      : undefined,
    traction: techInfo.transmission?.driveType || undefined,
    autonomie: techInfo.electric?.range?.wltp 
      ? `${techInfo.electric.range.wltp} km`
      : undefined,
    autonomieElectrique: techInfo.engine?.hybridMode?.electricRange
      ? `${techInfo.engine.hybridMode.electricRange} km`
      : undefined,
    autonomieTotale: techInfo.engine?.rangeExtender 
      ? `${techInfo.electric?.range?.wltp || 0} km (électrique) + prolongateur`
      : undefined,
    batterie: techInfo.electric?.batteryCapacity 
      ? `${techInfo.electric.batteryCapacity} kWh`
      : techInfo.engine?.hybridMode?.batteryCapacity
      ? `${techInfo.engine.hybridMode.batteryCapacity} kWh`
      : undefined,
    chargeRapide: techInfo.electric?.chargingTime?.rapid 
      ? `${techInfo.electric.chargingTime.rapid} min (DC rapide)`
      : techInfo.electric?.chargingTime?.ultraRapid
      ? `${techInfo.electric.chargingTime.ultraRapid} min (DC ultra-rapide)`
      : techInfo.electric?.chargingPower?.dc
      ? `${techInfo.electric.chargingPower.dc} kW (DC)`
      : undefined,
    longueur: techInfo.general?.dimensions?.length 
      ? `${techInfo.general.dimensions.length} mm`
      : undefined,
    largeur: techInfo.general?.dimensions?.width 
      ? `${techInfo.general.dimensions.width} mm`
      : undefined,
    hauteur: techInfo.general?.dimensions?.height 
      ? `${techInfo.general.dimensions.height} mm`
      : undefined,
    poids: techInfo.general?.weight 
      ? `${techInfo.general.weight} kg`
      : undefined,
    nbPlaces: techInfo.body?.seats || undefined,
    nbPortes: techInfo.body?.doors || undefined,
    volumeCoffre: techInfo.additionalDetails?.capacities?.trunk 
      ? `${techInfo.additionalDetails.capacities.trunk} L`
      : undefined,
    garantie: techInfo.warranty?.years 
      ? `${techInfo.warranty.years} ans${techInfo.warranty.kilometers ? ` / ${techInfo.warranty.kilometers} km` : ''}${techInfo.warranty.type ? ` (${techInfo.warranty.type})` : ''}`
      : undefined,
    normeEmission: techInfo.engine?.emissionStandard || techInfo.additionalDetails?.certifications?.euroStandard || undefined,
    infodivertissement: techInfo.onboardSystems?.infotainment 
      ? [
          techInfo.onboardSystems.infotainment.screenSize ? `Écran ${techInfo.onboardSystems.infotainment.screenSize}"` : undefined,
          techInfo.onboardSystems.infotainment.operatingSystem,
          techInfo.onboardSystems.infotainment.soundSystem?.brand ? `Audio ${techInfo.onboardSystems.infotainment.soundSystem.brand}` : undefined,
          ...(techInfo.equipment?.multimedia || [])
        ].filter(Boolean) as string[]
      : techInfo.equipment?.multimedia || undefined,
    navigation: techInfo.onboardSystems?.infotainment?.appIntegration?.filter(app => 
      app.toLowerCase().includes('navigation') || app.toLowerCase().includes('gps') || app.toLowerCase().includes('map')
    ) || undefined,
    assistanceConduite: techInfo.onboardSystems?.adas 
      ? Object.entries(techInfo.onboardSystems.adas)
          .filter(([_, value]) => value === true)
          .map(([key, _]) => {
            const labels: Record<string, string> = {
              adaptiveCruiseControl: 'Régulateur adaptatif',
              laneKeepingAssist: 'Aide au maintien de voie',
              blindSpotMonitoring: 'Détection angle mort',
              rearCrossTrafficAlert: 'Alerte trafic arrière',
              forwardCollisionWarning: 'Avertissement collision',
              autonomousEmergencyBraking: 'Freinage urgence auto',
              trafficSignRecognition: 'Reconnaissance panneaux',
              driverAttentionMonitoring: 'Surveillance conducteur',
              nightVision: 'Vision nocturne',
              headUpDisplay: 'Affichage tête haute'
            }
            return labels[key] || key
          })
      : undefined,
    connectivite: techInfo.onboardSystems?.infotainment 
      ? [
          techInfo.onboardSystems.infotainment.wifi ? 'WiFi' : undefined,
          techInfo.onboardSystems.infotainment.hotspot ? 'Point d\'accès WiFi' : undefined,
          techInfo.onboardSystems.infotainment.wirelessCharging ? 'Charge sans fil' : undefined,
          techInfo.onboardSystems.infotainment.usbPorts ? `${techInfo.onboardSystems.infotainment.usbPorts} ports USB` : undefined,
          techInfo.onboardSystems.infotainment.voiceControl ? 'Contrôle vocal' : undefined,
        ].filter(Boolean) as string[]
      : undefined,
    securite: techInfo.equipment?.safety || undefined,
    confort: techInfo.equipment?.comfort || undefined,
    interieur: techInfo.equipment?.interior || undefined,
    exterieur: techInfo.equipment?.exterior || undefined,
    reservoir: techInfo.additionalDetails?.capacities?.fuelTank 
      ? `${techInfo.additionalDetails.capacities.fuelTank} L`
      : undefined,
    pneus: techInfo.additionalDetails?.maintenance?.tirePressure 
      ? `Avant: ${techInfo.additionalDetails.maintenance.tirePressure.front || 'N/A'} bar, Arrière: ${techInfo.additionalDetails.maintenance.tirePressure.rear || 'N/A'} bar`
      : undefined,
    freinage: undefined, // Pas dans TechnicalInfo moderne
    suspension: undefined, // Pas dans TechnicalInfo moderne
    eclairage: undefined, // Pas dans TechnicalInfo moderne
    autres: techInfo.additionalDetails?.specialFeatures || undefined,
  }
}

export function TechnicalSpecsCard({
  technicalInfo,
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
}: TechnicalSpecsCardProps) {
  const t = useTranslations('vehicles')
  const techInfo = convertTechInfo(technicalInfo)

  return (
    <Card className="border-gold/20 bg-trading-bg-card shadow-lg">
      <CardHeader>
        <CardTitle className="text-3xl text-gold font-serif">{t('details.technicalInfo')}</CardTitle>
        <p className="text-sm text-trading-text-light mt-2">
          {vehicleBrand} {vehicleModel} {vehicleYear} - Toutes les spécifications détaillées
        </p>
      </CardHeader>
      <CardContent className="space-y-8">
        {/* Grille des spécifications principales */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {/* Informations générales */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Informations générales</h3>
            <div className="space-y-2">
              <div className="flex justify-between py-1.5 border-b border-gold/5">
                <span className="text-trading-text-light text-sm">Marque</span>
                <span className="text-trading-text-dark font-semibold text-sm">{vehicleBrand}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gold/5">
                <span className="text-trading-text-light text-sm">Modèle</span>
                <span className="text-trading-text-dark font-semibold text-sm">{vehicleModel}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gold/5">
                <span className="text-trading-text-light text-sm">Année</span>
                <span className="text-trading-text-dark font-semibold text-sm">{vehicleYear}</span>
              </div>
              {vehicleMileage && (
                <div className="flex justify-between py-1.5 border-b border-gold/5">
                  <span className="text-trading-text-light text-sm">Kilométrage</span>
                  <span className="text-trading-text-dark font-semibold text-sm">
                    {formatInteger({ value: vehicleMileage, locale })} km
                  </span>
                </div>
              )}
              {vehicleColor && (
                <div className="flex justify-between py-1.5">
                  <span className="text-trading-text-light text-sm">Couleur</span>
                  <span className="text-trading-text-dark font-semibold text-sm">{vehicleColor}</span>
                </div>
              )}
            </div>
          </div>

          {/* Motorisation */}
          {(vehicleFuelType || techInfo?.puissance || techInfo?.couple || techInfo?.cylindree || techInfo?.consommation) && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Motorisation</h3>
              <div className="space-y-2">
                {vehicleFuelType && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Type de carburant</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{vehicleFuelType}</span>
                  </div>
                )}
                {techInfo?.puissance && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Puissance</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.puissance}</span>
                  </div>
                )}
                {techInfo?.couple && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Couple</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.couple}</span>
                  </div>
                )}
                {techInfo?.cylindree && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Cylindrée</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.cylindree}</span>
                  </div>
                )}
                {techInfo?.consommation && (
                  <div className="flex justify-between py-1.5">
                    <span className="text-trading-text-light text-sm">Consommation</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.consommation}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Performances */}
          {(techInfo?.acceleration || techInfo?.vitesseMax || vehicleTransmission || techInfo?.traction) && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Performances</h3>
              <div className="space-y-2">
                {techInfo?.acceleration && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Accélération</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.acceleration}</span>
                  </div>
                )}
                {techInfo?.vitesseMax && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Vitesse max</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.vitesseMax}</span>
                  </div>
                )}
                {vehicleTransmission && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Transmission</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{vehicleTransmission}</span>
                  </div>
                )}
                {techInfo?.traction && (
                  <div className="flex justify-between py-1.5">
                    <span className="text-trading-text-light text-sm">Traction</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.traction}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Autonomie et batterie */}
          {(techInfo?.autonomie || techInfo?.autonomieElectrique || techInfo?.autonomieTotale || techInfo?.batterie || techInfo?.chargeRapide) && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Autonomie et batterie</h3>
              <div className="space-y-2">
                {techInfo?.autonomie && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Autonomie</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.autonomie}</span>
                  </div>
                )}
                {techInfo?.autonomieElectrique && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Autonomie électrique</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.autonomieElectrique}</span>
                  </div>
                )}
                {techInfo?.autonomieTotale && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Autonomie totale</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.autonomieTotale}</span>
                  </div>
                )}
                {techInfo?.batterie && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Capacité batterie</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.batterie}</span>
                  </div>
                )}
                {techInfo?.chargeRapide && (
                  <div className="flex justify-between py-1.5">
                    <span className="text-trading-text-light text-sm">Charge rapide</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.chargeRapide}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Dimensions */}
          {(techInfo?.longueur || techInfo?.largeur || techInfo?.hauteur || techInfo?.poids) && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Dimensions</h3>
              <div className="space-y-2">
                {techInfo?.longueur && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Longueur</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.longueur}</span>
                  </div>
                )}
                {techInfo?.largeur && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Largeur</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.largeur}</span>
                  </div>
                )}
                {techInfo?.hauteur && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Hauteur</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.hauteur}</span>
                  </div>
                )}
                {techInfo?.poids && (
                  <div className="flex justify-between py-1.5">
                    <span className="text-trading-text-light text-sm">Poids</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.poids}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Habitabilité */}
          {(techInfo?.nbPlaces || techInfo?.nbPortes || techInfo?.volumeCoffre) && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Habitabilité</h3>
              <div className="space-y-2">
                {techInfo?.nbPlaces && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Places</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.nbPlaces}</span>
                  </div>
                )}
                {techInfo?.nbPortes && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Portes</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.nbPortes}</span>
                  </div>
                )}
                {techInfo?.volumeCoffre && (
                  <div className="flex justify-between py-1.5">
                    <span className="text-trading-text-light text-sm">Volume coffre</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.volumeCoffre}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Éligibilité et garantie — Famille soft-hide vitrine */}
          {(isEligibleFCR || techInfo?.garantie || techInfo?.normeEmission) && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-gold font-serif border-b-2 border-gold/30 pb-2">Éligibilité et garantie</h3>
              <div className="space-y-2">
                {isEligibleFCR && (
                  <div className="flex items-center gap-2 py-1.5 border-b border-gold/5">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <span className="text-trading-text-light text-sm">Régime FCR</span>
                    <span className="text-trading-text-dark font-semibold text-sm text-green-600 ml-auto">Éligible</span>
                  </div>
                )}
                {techInfo?.normeEmission && (
                  <div className="flex justify-between py-1.5 border-b border-gold/5">
                    <span className="text-trading-text-light text-sm">Norme émission</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.normeEmission}</span>
                  </div>
                )}
                {techInfo?.garantie && (
                  <div className="flex justify-between py-1.5">
                    <span className="text-trading-text-light text-sm">Garantie</span>
                    <span className="text-trading-text-dark font-semibold text-sm">{techInfo.garantie}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Systèmes Embarqués */}
        {(techInfo?.systemesEmbarkes || techInfo?.infodivertissement || techInfo?.navigation || techInfo?.assistanceConduite || techInfo?.connectivite) && (
          <div className="space-y-4 pt-6 border-t-2 border-gold/20">
            <h3 className="text-2xl font-bold text-gold font-serif">Systèmes embarqués et technologies</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {techInfo?.infodivertissement && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Infodivertissement</h4>
                  {Array.isArray(techInfo.infodivertissement) ? (
                    <ul className="space-y-2">
                      {techInfo.infodivertissement.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.infodivertissement}</p>
                  )}
                </div>
              )}
              {techInfo?.navigation && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Navigation</h4>
                  {Array.isArray(techInfo.navigation) ? (
                    <ul className="space-y-2">
                      {techInfo.navigation.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.navigation}</p>
                  )}
                </div>
              )}
              {techInfo?.assistanceConduite && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Assistance à la conduite</h4>
                  {Array.isArray(techInfo.assistanceConduite) ? (
                    <ul className="space-y-2">
                      {techInfo.assistanceConduite.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.assistanceConduite}</p>
                  )}
                </div>
              )}
              {techInfo?.connectivite && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Connectivité</h4>
                  {Array.isArray(techInfo.connectivite) ? (
                    <ul className="space-y-2">
                      {techInfo.connectivite.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.connectivite}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Équipements */}
        {(techInfo?.securite || techInfo?.confort || techInfo?.interieur || techInfo?.exterieur) && (
          <div className="space-y-6 pt-6 border-t-2 border-gold/20">
            <h3 className="text-2xl font-bold text-gold font-serif">Équipements</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {techInfo?.securite && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Sécurité</h4>
                  {Array.isArray(techInfo.securite) ? (
                    <ul className="grid gap-2 md:grid-cols-1">
                      {techInfo.securite.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.securite}</p>
                  )}
                </div>
              )}
              {techInfo?.confort && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Confort</h4>
                  {Array.isArray(techInfo.confort) ? (
                    <ul className="grid gap-2 md:grid-cols-1">
                      {techInfo.confort.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.confort}</p>
                  )}
                </div>
              )}
              {techInfo?.interieur && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Intérieur</h4>
                  {Array.isArray(techInfo.interieur) ? (
                    <ul className="grid gap-2 md:grid-cols-1">
                      {techInfo.interieur.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.interieur}</p>
                  )}
                </div>
              )}
              {techInfo?.exterieur && (
                <div className="space-y-3 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-lg font-semibold text-gold">Extérieur</h4>
                  {Array.isArray(techInfo.exterieur) ? (
                    <ul className="grid gap-2 md:grid-cols-1">
                      {techInfo.exterieur.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.exterieur}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Informations complémentaires */}
        {(techInfo?.reservoir || techInfo?.pneus || techInfo?.freinage || techInfo?.suspension || techInfo?.eclairage || techInfo?.autres) && (
          <div className="space-y-4 pt-6 border-t-2 border-gold/20">
            <h3 className="text-2xl font-bold text-gold font-serif">Informations complémentaires</h3>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {techInfo?.reservoir && (
                <div className="flex justify-between py-2 px-4 rounded-lg bg-gold/5 border border-gold/10">
                  <span className="text-trading-text-light text-sm">Capacité réservoir</span>
                  <span className="text-trading-text-dark font-semibold text-sm">{techInfo.reservoir}</span>
                </div>
              )}
              {techInfo?.pneus && (
                <div className="flex justify-between py-2 px-4 rounded-lg bg-gold/5 border border-gold/10">
                  <span className="text-trading-text-light text-sm">Pneus</span>
                  <span className="text-trading-text-dark font-semibold text-sm">{techInfo.pneus}</span>
                </div>
              )}
              {techInfo?.freinage && (
                <div className="flex justify-between py-2 px-4 rounded-lg bg-gold/5 border border-gold/10">
                  <span className="text-trading-text-light text-sm">Freinage</span>
                  <span className="text-trading-text-dark font-semibold text-sm">{techInfo.freinage}</span>
                </div>
              )}
              {techInfo?.suspension && (
                <div className="flex justify-between py-2 px-4 rounded-lg bg-gold/5 border border-gold/10">
                  <span className="text-trading-text-light text-sm">Suspension</span>
                  <span className="text-trading-text-dark font-semibold text-sm">{techInfo.suspension}</span>
                </div>
              )}
              {techInfo?.eclairage && (
                <div className="flex justify-between py-2 px-4 rounded-lg bg-gold/5 border border-gold/10">
                  <span className="text-trading-text-light text-sm">Éclairage</span>
                  <span className="text-trading-text-dark font-semibold text-sm">{techInfo.eclairage}</span>
                </div>
              )}
              {techInfo?.autres && (
                <div className="md:col-span-3 space-y-2 p-4 rounded-lg bg-gold/5 border border-gold/10">
                  <h4 className="text-md font-semibold text-gold">Autres informations</h4>
                  {Array.isArray(techInfo.autres) ? (
                    <ul className="space-y-1">
                      {techInfo.autres.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-trading-text-light">
                          <CheckCircle2 className="h-4 w-4 text-gold mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-trading-text-light">{techInfo.autres}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
