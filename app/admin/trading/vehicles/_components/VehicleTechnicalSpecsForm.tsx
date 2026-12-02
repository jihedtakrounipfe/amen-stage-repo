"use client"

import { useState, useEffect } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { TechnicalInfo, validateTechnicalInfo } from "@/lib/vehicle-helpers"
import { LocalCreatableSelect } from "./LocalCreatableSelect"

interface VehicleTechnicalSpecsFormProps {
  initialData?: Partial<TechnicalInfo>
  /** FCR = régime import neuf ; masqué pour les occasions (Amen Cars / Tritonis occasion). */
  showFcrEligibility?: boolean
}

export function VehicleTechnicalSpecsForm({
  initialData,
  showFcrEligibility = true,
}: VehicleTechnicalSpecsFormProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['general']))
  const [formData, setFormData] = useState<Partial<TechnicalInfo>>(() => {
    const data = { ...(initialData || {}) } as Partial<TechnicalInfo> & {
      eligibility?: Record<string, unknown>
    }
    if (!showFcrEligibility) {
      data.eligibility = { ...(data.eligibility || {}), eligibleFCR: false }
    }
    return data
  })

  useEffect(() => {
    if (showFcrEligibility) return
    setFormData((prev) => {
      const eligibility = { ...((prev as any).eligibility || {}), eligibleFCR: false }
      const next = { ...prev, eligibility }
      const hiddenInput = document.getElementById("vehicleTechnicalInfo") as HTMLInputElement | null
      if (hiddenInput) hiddenInput.value = JSON.stringify(next)
      return next
    })
  }, [showFcrEligibility])

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections)
    if (newExpanded.has(section)) {
      newExpanded.delete(section)
    } else {
      newExpanded.add(section)
    }
    setExpandedSections(newExpanded)
  }

  const updateField = (section: string, field: string, value: any) => {
    setFormData(prev => {
      const newData = { ...prev }
      if (!newData[section as keyof TechnicalInfo]) {
        newData[section as keyof TechnicalInfo] = {} as any
      }
      const sectionData = newData[section as keyof TechnicalInfo] as any
      if (field.includes('.')) {
        const [parent, child] = field.split('.')
        if (!sectionData[parent]) {
          sectionData[parent] = {}
        }
        sectionData[parent][child] = value === '' ? undefined : (isNaN(Number(value)) ? value : Number(value))
      } else {
        sectionData[field] = value === '' ? undefined : (isNaN(Number(value)) ? value : Number(value))
      }
      
      // Mettre à jour le champ hidden
      const hiddenInput = document.getElementById("vehicleTechnicalInfo") as HTMLInputElement
      if (hiddenInput) {
        hiddenInput.value = JSON.stringify(newData)
      }
      
      return newData
    })
  }

  const updateArrayField = (section: string, field: string, value: string) => {
    setFormData(prev => {
      const newData = { ...prev }
      if (!newData[section as keyof TechnicalInfo]) {
        newData[section as keyof TechnicalInfo] = {} as any
      }
      const sectionData = newData[section as keyof TechnicalInfo] as any
      if (!sectionData[field]) {
        sectionData[field] = []
      }
      const items = value.split(',').map(s => s.trim()).filter(s => s.length > 0)
      sectionData[field] = items
      
      const hiddenInput = document.getElementById("vehicleTechnicalInfo") as HTMLInputElement
      if (hiddenInput) {
        hiddenInput.value = JSON.stringify(newData)
      }
      
      return newData
    })
  }

  // Initialiser le champ hidden
  useEffect(() => {
    const hiddenInput = document.getElementById("vehicleTechnicalInfo") as HTMLInputElement
    if (hiddenInput && formData) {
      hiddenInput.value = JSON.stringify(formData)
    }
  }, [formData])

  const SectionHeader = ({ section, title }: { section: string; title: string }) => (
    <button
      type="button"
      onClick={() => toggleSection(section)}
      className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-t-lg transition-colors"
    >
      <h3 className="font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {expandedSections.has(section) ? (
        <ChevronUp className="h-5 w-5 text-slate-600 dark:text-slate-400" />
      ) : (
        <ChevronDown className="h-5 w-5 text-slate-600 dark:text-slate-400" />
      )}
    </button>
  )

  return (
    <div className="space-y-4">
      {/* Informations Générales */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="general" title="Informations Générales" />
        {expandedSections.has('general') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">VIN</label>
              <input
                type="text"
                defaultValue={(formData.general as any)?.vin}
                onChange={(e) => updateField('general', 'vin', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Numéro de châssis</label>
              <input
                type="text"
                defaultValue={(formData.general as any)?.chassisNumber}
                onChange={(e) => updateField('general', 'chassisNumber', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Pays d&apos;origine</label>
              <LocalCreatableSelect
                value={(formData.general as any)?.countryOfOrigin || ""}
                onChange={(v) => updateField('general', 'countryOfOrigin', v)}
                options={["Chine (CN)", "Japon (JP)", "Corée (KR)", "CN", "JP", "KR", "Autre"]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Code HS</label>
              <input
                type="text"
                defaultValue={(formData.general as any)?.hsCode}
                onChange={(e) => updateField('general', 'hsCode', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Poids (kg)</label>
              <input
                type="number"
                step="0.01"
                defaultValue={(formData.general as any)?.weight}
                onChange={(e) => updateField('general', 'weight', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Longueur (mm)</label>
              <input
                type="number"
                defaultValue={(formData.general as any)?.dimensions?.length}
                onChange={(e) => updateField('general', 'dimensions.length', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Largeur (mm)</label>
              <input
                type="number"
                defaultValue={(formData.general as any)?.dimensions?.width}
                onChange={(e) => updateField('general', 'dimensions.width', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Hauteur (mm)</label>
              <input
                type="number"
                defaultValue={(formData.general as any)?.dimensions?.height}
                onChange={(e) => updateField('general', 'dimensions.height', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Moteur */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="engine" title="Moteur" />
        {expandedSections.has('engine') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type</label>
              <LocalCreatableSelect
                value={(formData.engine as any)?.type || ""}
                onChange={(v) => updateField('engine', 'type', v)}
                options={["essence", "diesel", "electrique", "hybride", "phev"]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Cylindrée (cm³)</label>
              <input
                type="number"
                defaultValue={(formData.engine as any)?.displacement}
                onChange={(e) => updateField('engine', 'displacement', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre de cylindres</label>
              <input
                type="number"
                defaultValue={(formData.engine as any)?.cylinders}
                onChange={(e) => updateField('engine', 'cylinders', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Puissance (CV)</label>
              <input
                type="number"
                defaultValue={(formData.engine as any)?.power}
                onChange={(e) => updateField('engine', 'power', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Couple (Nm)</label>
              <input
                type="number"
                defaultValue={(formData.engine as any)?.torque}
                onChange={(e) => updateField('engine', 'torque', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Consommation urbaine (L/100km)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.engine as any)?.fuelConsumption?.urban}
                onChange={(e) => updateField('engine', 'fuelConsumption.urban', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Consommation mixte (L/100km)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.engine as any)?.fuelConsumption?.combined}
                onChange={(e) => updateField('engine', 'fuelConsumption.combined', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Émissions CO2 (g/km)</label>
              <input
                type="number"
                defaultValue={(formData.engine as any)?.co2Emissions}
                onChange={(e) => updateField('engine', 'co2Emissions', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Consommation électrique (kWh/100km)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.engine as any)?.fuelConsumption?.electric}
                onChange={(e) => updateField('engine', 'fuelConsumption.electric', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            {/* PHEV - Hybride Rechargeable */}
            <div className="md:col-span-2 border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">PHEV (Hybride Rechargeable)</h4>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Autonomie électrique (km)</label>
                  <input
                    type="number"
                    defaultValue={(formData.engine as any)?.hybridMode?.electricRange}
                    onChange={(e) => updateField('engine', 'hybridMode.electricRange', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Puissance combinée (kW)</label>
                  <input
                    type="number"
                    defaultValue={(formData.engine as any)?.hybridMode?.combinedPower}
                    onChange={(e) => updateField('engine', 'hybridMode.combinedPower', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Capacité batterie (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    defaultValue={(formData.engine as any)?.hybridMode?.batteryCapacity}
                    onChange={(e) => updateField('engine', 'hybridMode.batteryCapacity', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Transmission */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="transmission" title="Transmission" />
        {expandedSections.has('transmission') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type</label>
              <LocalCreatableSelect
                value={(formData.transmission as any)?.type || ""}
                onChange={(v) => updateField('transmission', 'type', v)}
                options={["manuelle", "automatique", "cvt"]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre de rapports</label>
              <input
                type="number"
                defaultValue={(formData.transmission as any)?.gears}
                onChange={(e) => updateField('transmission', 'gears', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Transmission</label>
              <LocalCreatableSelect
                value={(formData.transmission as any)?.driveType || ""}
                onChange={(v) => updateField('transmission', 'driveType', v)}
                options={["2WD", "4WD", "AWD"]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
          </div>
        )}
      </div>

      {/* Performance */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="performance" title="Performance" />
        {expandedSections.has('performance') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Vitesse max (km/h)</label>
              <input
                type="number"
                defaultValue={(formData.performance as any)?.topSpeed}
                onChange={(e) => updateField('performance', 'topSpeed', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">0-100 km/h (s)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.performance as any)?.acceleration0to100}
                onChange={(e) => updateField('performance', 'acceleration0to100', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Carrosserie */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="body" title="Carrosserie" />
        {expandedSections.has('body') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type</label>
              <LocalCreatableSelect
                value={(formData.body as any)?.type || ""}
                onChange={(v) => updateField('body', 'type', v)}
                options={[
                  "Berline",
                  "SUV",
                  "Coupé",
                  "Break",
                  "Monospace",
                  "Cabriolet",
                  "Roadster",
                  "Pick-up",
                  "Fourgonnette",
                  "Utilitaire",
                  "Crossover",
                  "Sport Utility",
                  "Limousine",
                  "Autre",
                ]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre de portes</label>
              <input
                type="number"
                defaultValue={(formData.body as any)?.doors}
                onChange={(e) => updateField('body', 'doors', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre de places</label>
              <input
                type="number"
                defaultValue={(formData.body as any)?.seats}
                onChange={(e) => updateField('body', 'seats', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Couleurs disponibles (palette)</label>
              <div className="flex flex-wrap gap-2">
                {[
                  'Blanc', 'Noir', 'Gris', 'Argent', 'Rouge', 'Bleu', 'Vert', 'Jaune', 'Orange',
                  'Marron', 'Beige', 'Bordeaux', 'Violet', 'Rose', 'Or', 'Cuivre', 'Bronze'
                ].map((color) => {
                  const isSelected = (formData.body as any)?.availableColors?.includes(color) || false;
                  return (
                    <label key={color} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        defaultChecked={isSelected}
                        onChange={(e) => {
                          const currentColors = (formData.body as any)?.availableColors || [];
                          const newColors = e.target.checked
                            ? [...currentColors, color]
                            : currentColors.filter((c: string) => c !== color);
                          setFormData(prev => ({
                            ...prev,
                            body: {
                              ...prev.body,
                              availableColors: newColors,
                            },
                          }));
                        }}
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                      />
                      <span className="text-xs text-slate-700 dark:text-slate-300">{color}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Couleur intérieure</label>
              <LocalCreatableSelect
                value={(formData.body as any)?.interiorColor || ""}
                onChange={(v) => updateField('body', 'interiorColor', v)}
                options={[
                  "Noir",
                  "Beige",
                  "Gris",
                  "Marron",
                  "Bordeaux",
                  "Crème",
                  "Blanc",
                  "Rouge",
                  "Bleu",
                  "Vert",
                  "Autre",
                ]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
          </div>
        )}
      </div>

      {/* Équipements */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="equipment" title="Équipements" />
        {expandedSections.has('equipment') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Sécurité (séparés par virgules)</label>
              <input
                type="text"
                defaultValue={(formData.equipment as any)?.safety?.join(', ')}
                onChange={(e) => updateArrayField('equipment', 'safety', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Airbags, ABS, ESP..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Confort (séparés par virgules)</label>
              <input
                type="text"
                defaultValue={(formData.equipment as any)?.comfort?.join(', ')}
                onChange={(e) => updateArrayField('equipment', 'comfort', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Climatisation, sièges chauffants..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Multimédia (séparés par virgules)</label>
              <input
                type="text"
                defaultValue={(formData.equipment as any)?.multimedia?.join(', ')}
                onChange={(e) => updateArrayField('equipment', 'multimedia', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Radio, GPS, Bluetooth..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Extérieur (séparés par virgules)</label>
              <input
                type="text"
                defaultValue={(formData.equipment as any)?.exterior?.join(', ')}
                onChange={(e) => updateArrayField('equipment', 'exterior', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Phares LED, toit ouvrant..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Intérieur (séparés par virgules)</label>
              <input
                type="text"
                defaultValue={(formData.equipment as any)?.interior?.join(', ')}
                onChange={(e) => updateArrayField('equipment', 'interior', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Cuir, bois..."
              />
            </div>
          </div>
        )}
      </div>

      {/* Systèmes électriques enrichis */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="electric" title="Systèmes Électriques (EV/PHEV/REEV)" />
        {expandedSections.has('electric') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Capacité batterie (kWh)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.electric as any)?.batteryCapacity}
                onChange={(e) => updateField('electric', 'batteryCapacity', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type de batterie</label>
              <LocalCreatableSelect
                value={(formData.electric as any)?.batteryType || ""}
                onChange={(v) => updateField('electric', 'batteryType', v)}
                options={[
                  "Lithium-ion",
                  "LFP (Lithium Fer Phosphate)",
                  "NMC (Nickel Manganèse Cobalt)",
                  "NCA (Nickel Cobalt Aluminium)",
                  "LTO (Lithium Titanate)",
                  "Autre",
                ]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tension batterie (V)</label>
              <input
                type="number"
                defaultValue={(formData.electric as any)?.batteryVoltage}
                onChange={(e) => updateField('electric', 'batteryVoltage', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Autonomie WLTP (km)</label>
              <input
                type="number"
                defaultValue={(formData.electric as any)?.range?.wltp}
                onChange={(e) => updateField('electric', 'range.wltp', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Charge lente AC (heures - 3.7kW)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.electric as any)?.chargingTime?.slow}
                onChange={(e) => updateField('electric', 'chargingTime.slow', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Charge rapide DC (minutes - 50kW+)</label>
              <input
                type="number"
                defaultValue={(formData.electric as any)?.chargingTime?.rapid}
                onChange={(e) => updateField('electric', 'chargingTime.rapid', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type connecteur</label>
              <LocalCreatableSelect
                value={(formData.electric as any)?.chargingPort || ""}
                onChange={(v) => updateField('electric', 'chargingPort', v)}
                options={[
                  "Type 2 (Mennekes)",
                  "CCS (Combo)",
                  "CHAdeMO",
                  "Type 1 (SAE J1772)",
                  "Tesla Supercharger",
                  "GB/T",
                  "Autre",
                ]}
                placeholder="Rechercher ou ajouter..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Puissance charge AC max (kW)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.electric as any)?.chargingPower?.ac}
                onChange={(e) => updateField('electric', 'chargingPower.ac', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Puissance charge DC max (kW)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.electric as any)?.chargingPower?.dc}
                onChange={(e) => updateField('electric', 'chargingPower.dc', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Puissance moteur (kW)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.electric as any)?.motorPower}
                onChange={(e) => updateField('electric', 'motorPower', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Couple moteur (Nm)</label>
              <input
                type="number"
                defaultValue={(formData.electric as any)?.motorTorque}
                onChange={(e) => updateField('electric', 'motorTorque', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre de moteurs</label>
              <input
                type="number"
                defaultValue={(formData.electric as any)?.numberOfMotors}
                onChange={(e) => updateField('electric', 'numberOfMotors', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                defaultChecked={(formData.electric as any)?.regenerativeBraking}
                onChange={(e) => updateField('electric', 'regenerativeBraking', e.target.checked)}
                className="rounded border-slate-300"
              />
              <label className="text-sm text-slate-700 dark:text-slate-300">Freinage régénératif</label>
            </div>
          </div>
        )}
      </div>

      {/* Systèmes embarqués */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="onboardSystems" title="Systèmes Embarqués" />
        {expandedSections.has('onboardSystems') && (
          <div className="p-4 space-y-6 bg-white dark:bg-slate-800">
            {/* ADAS */}
            <div>
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">ADAS (Aide à la Conduite)</h4>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.adaptiveCruiseControl}
                    onChange={(e) => updateField('onboardSystems', 'adas.adaptiveCruiseControl', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Régulateur adaptatif</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.laneKeepingAssist}
                    onChange={(e) => updateField('onboardSystems', 'adas.laneKeepingAssist', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Aide au maintien de voie</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.blindSpotMonitoring}
                    onChange={(e) => updateField('onboardSystems', 'adas.blindSpotMonitoring', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Détection angle mort</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.forwardCollisionWarning}
                    onChange={(e) => updateField('onboardSystems', 'adas.forwardCollisionWarning', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Avertissement collision</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.autonomousEmergencyBraking}
                    onChange={(e) => updateField('onboardSystems', 'adas.autonomousEmergencyBraking', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Freinage d&apos;urgence auto</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.trafficSignRecognition}
                    onChange={(e) => updateField('onboardSystems', 'adas.trafficSignRecognition', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Reconnaissance panneaux</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.headUpDisplay}
                    onChange={(e) => updateField('onboardSystems', 'adas.headUpDisplay', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Affichage tête haute</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.parkingAssist?.automatic}
                    onChange={(e) => updateField('onboardSystems', 'adas.parkingAssist.automatic', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Stationnement automatique</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.adas?.parkingAssist?.surround}
                    onChange={(e) => updateField('onboardSystems', 'adas.parkingAssist.surround', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Caméras 360°</label>
                </div>
              </div>
            </div>

            {/* Infotainment */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Infotainment</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Taille écran (pouces)</label>
                  <input
                    type="number"
                    step="0.1"
                    defaultValue={(formData.onboardSystems as any)?.infotainment?.screenSize}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.screenSize', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Système d&apos;exploitation</label>
                  <input
                    type="text"
                    defaultValue={(formData.onboardSystems as any)?.infotainment?.operatingSystem}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.operatingSystem', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                    placeholder="Android Auto, Apple CarPlay..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre ports USB</label>
                  <input
                    type="number"
                    defaultValue={(formData.onboardSystems as any)?.infotainment?.usbPorts}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.usbPorts', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Système audio (marque)</label>
                  <input
                    type="text"
                    defaultValue={(formData.onboardSystems as any)?.infotainment?.soundSystem?.brand}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.soundSystem.brand', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                    placeholder="Harman Kardon, Bose..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre d&apos;enceintes</label>
                  <input
                    type="number"
                    defaultValue={(formData.onboardSystems as any)?.infotainment?.soundSystem?.speakers}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.soundSystem.speakers', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.infotainment?.wirelessCharging}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.wirelessCharging', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Charge sans fil smartphone</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.infotainment?.wifi}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.wifi', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">WiFi intégré</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.infotainment?.voiceControl}
                    onChange={(e) => updateField('onboardSystems', 'infotainment.voiceControl', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Contrôle vocal</label>
                </div>
              </div>
            </div>

            {/* Climatisation et confort */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Climatisation et Confort</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type climatisation</label>
                  <LocalCreatableSelect
                    value={(formData.onboardSystems as any)?.climateControl?.type || ""}
                    onChange={(v) => updateField('onboardSystems', 'climateControl.type', v)}
                    options={["manuelle", "automatique", "bi-zone", "tri-zone", "quad-zone"]}
                    placeholder="Rechercher ou ajouter..."
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.climateControl?.heatedSeats?.front}
                    onChange={(e) => updateField('onboardSystems', 'climateControl.heatedSeats.front', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Sièges chauffants avant</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.climateControl?.ventilatedSeats?.front}
                    onChange={(e) => updateField('onboardSystems', 'climateControl.ventilatedSeats.front', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Sièges ventilés avant</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.climateControl?.heatedSeats?.steeringWheel}
                    onChange={(e) => updateField('onboardSystems', 'climateControl.heatedSeats.steeringWheel', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Volant chauffant</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.climateControl?.massageSeats}
                    onChange={(e) => updateField('onboardSystems', 'climateControl.massageSeats', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Sièges massants</label>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type toit ouvrant</label>
                  <input
                    type="text"
                    defaultValue={(formData.onboardSystems as any)?.climateControl?.sunroof?.type}
                    onChange={(e) => updateField('onboardSystems', 'climateControl.sunroof.type', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                    placeholder="Ouvrant, panoramique..."
                  />
                </div>
              </div>
            </div>

            {/* Éclairage */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Éclairage</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Type phares</label>
                  <LocalCreatableSelect
                    value={(formData.onboardSystems as any)?.lighting?.headlights || ""}
                    onChange={(v) => updateField('onboardSystems', 'lighting.headlights', v)}
                    options={["halogene", "xenon", "led", "matrixLed", "laser"]}
                    placeholder="Rechercher ou ajouter..."
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.lighting?.adaptive}
                    onChange={(e) => updateField('onboardSystems', 'lighting.adaptive', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Phares adaptatifs</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.lighting?.ambient}
                    onChange={(e) => updateField('onboardSystems', 'lighting.ambient', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Éclairage d&apos;ambiance</label>
                </div>
              </div>
            </div>

            {/* Confort de conduite */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Confort de Conduite</h4>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.drivingComfort?.airSuspension}
                    onChange={(e) => updateField('onboardSystems', 'drivingComfort.airSuspension', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Suspension pneumatique</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.drivingComfort?.adaptiveSuspension}
                    onChange={(e) => updateField('onboardSystems', 'drivingComfort.adaptiveSuspension', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Suspension adaptative</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.drivingComfort?.keylessEntry}
                    onChange={(e) => updateField('onboardSystems', 'drivingComfort.keylessEntry', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Entrée sans clé</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    defaultChecked={(formData.onboardSystems as any)?.drivingComfort?.handsFreeTrunk}
                    onChange={(e) => updateField('onboardSystems', 'drivingComfort.handsFreeTrunk', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <label className="text-sm text-slate-700 dark:text-slate-300">Hayon mains libres</label>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Modes de conduite (séparés par virgules)</label>
                  <input
                    type="text"
                    defaultValue={(formData.onboardSystems as any)?.drivingComfort?.driveModes?.join(', ')}
                    onChange={(e) => {
                      const items = e.target.value.split(',').map(s => s.trim()).filter(s => s.length > 0)
                      updateField('onboardSystems', 'drivingComfort.driveModes', items)
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                    placeholder="Eco, Sport, Comfort..."
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Détails supplémentaires */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="additionalDetails" title="Détails Supplémentaires" />
        {expandedSections.has('additionalDetails') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Réservoir carburant (L)</label>
              <input
                type="number"
                step="0.1"
                defaultValue={(formData.additionalDetails as any)?.capacities?.fuelTank}
                onChange={(e) => updateField('additionalDetails', 'capacities.fuelTank', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Volume coffre (L)</label>
              <input
                type="number"
                defaultValue={(formData.additionalDetails as any)?.capacities?.trunk}
                onChange={(e) => updateField('additionalDetails', 'capacities.trunk', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Charge utile max (kg)</label>
              <input
                type="number"
                defaultValue={(formData.additionalDetails as any)?.capacities?.maxPayload}
                onChange={(e) => updateField('additionalDetails', 'capacities.maxPayload', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Capacité remorquage (kg)</label>
              <input
                type="number"
                defaultValue={(formData.additionalDetails as any)?.capacities?.towingCapacity}
                onChange={(e) => updateField('additionalDetails', 'capacities.towingCapacity', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Norme Euro</label>
              <input
                type="text"
                defaultValue={(formData.additionalDetails as any)?.certifications?.euroStandard}
                onChange={(e) => updateField('additionalDetails', 'certifications.euroStandard', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Euro 6, Euro 7..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Note sécurité Euro NCAP</label>
              <input
                type="text"
                defaultValue={(formData.additionalDetails as any)?.certifications?.safetyRating}
                onChange={(e) => updateField('additionalDetails', 'certifications.safetyRating', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="5 étoiles..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Niveau de finition</label>
              <input
                type="text"
                defaultValue={(formData.additionalDetails as any)?.trim}
                onChange={(e) => updateField('additionalDetails', 'trim', e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Ex: Premium, Luxury..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Packages (séparés par virgules)</label>
              <input
                type="text"
                defaultValue={(formData.additionalDetails as any)?.packages?.join(', ')}
                onChange={(e) => {
                  const items = e.target.value.split(',').map(s => s.trim()).filter(s => s.length > 0)
                  updateField('additionalDetails', 'packages', items)
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm"
                placeholder="Pack Sport, Pack Confort..."
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                defaultChecked={(formData.additionalDetails as any)?.specialEdition}
                onChange={(e) => updateField('additionalDetails', 'specialEdition', e.target.checked)}
                className="rounded border-slate-300"
              />
              <label className="text-sm text-slate-700 dark:text-slate-300">Édition limitée</label>
            </div>
          </div>
        )}
      </div>

      {/* Éligibilités */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
        <SectionHeader section="eligibility" title="Éligibilités" />
        {expandedSections.has('eligibility') && (
          <div className="p-4 grid gap-4 md:grid-cols-2 bg-white dark:bg-slate-800">
            {showFcrEligibility ? (
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  defaultChecked={(formData.eligibility as any)?.eligibleFCR}
                  onChange={(e) => updateField('eligibility', 'eligibleFCR', e.target.checked)}
                  className="rounded border-slate-300"
                />
                <label className="text-sm text-slate-700 dark:text-slate-300">Éligible FCR</label>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                defaultChecked={(formData.eligibility as any)?.eligibleFamilyProgram}
                onChange={(e) => updateField('eligibility', 'eligibleFamilyProgram', e.target.checked)}
                className="rounded border-slate-300"
              />
              <label className="text-sm text-slate-700 dark:text-slate-300">Éligible Programme Famille</label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                defaultChecked={(formData.eligibility as any)?.isElectric}
                onChange={(e) => updateField('eligibility', 'isElectric', e.target.checked)}
                className="rounded border-slate-300"
              />
              <label className="text-sm text-slate-700 dark:text-slate-300">Électrique</label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                defaultChecked={(formData.eligibility as any)?.isPlugInHybrid}
                onChange={(e) => updateField('eligibility', 'isPlugInHybrid', e.target.checked)}
                className="rounded border-slate-300"
              />
              <label className="text-sm text-slate-700 dark:text-slate-300">Hybride Rechargeable (PHEV)</label>
            </div>
          </div>
        )}
      </div>

      {/* Champ hidden pour sauvegarder */}
      <input
        type="hidden"
        name="technicalInfo"
        value={JSON.stringify(formData)}
        id="vehicleTechnicalInfo"
      />
    </div>
  )
}
