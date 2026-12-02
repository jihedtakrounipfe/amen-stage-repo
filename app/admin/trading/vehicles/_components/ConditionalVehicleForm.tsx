'use client'

import { useState, useEffect } from 'react'
import { VehiclePricingManager } from './VehiclePricingManager'
import { VehicleTechnicalSpecsForm } from './VehicleTechnicalSpecsForm'
import { Info } from 'lucide-react'

interface ConditionalVehicleFormProps {
  condition: 'neuf' | 'occasion' | null
  initialTechnicalInfo?: any
  initialPricingInfo?: any
  initialShowPrices?: boolean
}

export function ConditionalVehicleForm({
  condition,
  initialTechnicalInfo,
  initialPricingInfo,
  initialShowPrices = true,
}: ConditionalVehicleFormProps) {
  const [currentCondition, setCurrentCondition] = useState<string | null>(condition || null)

  // Détecter les changements du champ condition
  useEffect(() => {
    const conditionSelect = document.querySelector('select[name="condition"]') as HTMLSelectElement
    if (!conditionSelect) return

    const updateCondition = () => {
      setCurrentCondition(conditionSelect.value || null)
    }

    // Initialiser
    updateCondition()

    // Écouter les changements
    conditionSelect.addEventListener('change', updateCondition)

    return () => {
      conditionSelect.removeEventListener('change', updateCondition)
    }
  }, [])

  const isNew = currentCondition === 'neuf'
  const isUsed = currentCondition === 'occasion'

  if (!currentCondition) {
    return (
      <div className="border border-slate-200 dark:border-slate-700 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
        <p className="text-sm text-blue-800 dark:text-blue-200">
          Veuillez sélectionner une condition (Neuf ou Occasion) pour continuer.
        </p>
      </div>
    )
  }

  if (isNew) {
    return (
      <div className="space-y-6">
        <div className="border border-slate-200 dark:border-slate-700 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                Véhicule neuf - Modèle catalogue
              </p>
              <p className="text-sm text-blue-800 dark:text-blue-200">
                Renseignez le prix FOB (principal sur le catalogue) et le prix CIF (affiché en dessous). Les versions peuvent compléter prix et fiches techniques.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            Gestion des prix
          </h3>
          <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            <input type="hidden" name="showPricesField" value="1" />
            <input
              type="checkbox"
              name="showPrices"
              value="true"
              defaultChecked={initialShowPrices}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                Afficher les prix sur le site
              </span>
              <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                Décoché : « Prix sur devis » côté public (aucun montant dans le HTML, non indexable par Google).
                Plusieurs versions → fourchette min–max automatique.
              </span>
            </span>
          </label>
          <VehiclePricingManager initialData={initialPricingInfo} showExw={false} />
        </div>

        <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            Caractéristiques techniques
          </h3>
          <VehicleTechnicalSpecsForm initialData={initialTechnicalInfo} />
        </div>
      </div>
    )
  }

  if (isUsed) {
    return (
      <div className="space-y-6">
        {/* Message informatif pour véhicules d'occasion */}
        <div className="border border-slate-200 dark:border-slate-700 bg-amber-50 dark:bg-amber-900/20 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-100 mb-1">
                Véhicule d&apos;occasion - Saisie recommandée
              </p>
              <p className="text-sm text-amber-800 dark:text-amber-200">
                Pour un véhicule d&apos;occasion, marque et modèle suffisent. L&apos;éligibilité FCR ne s&apos;applique pas aux occasions.
              </p>
            </div>
          </div>
        </div>

        {/* Section Gestion des prix */}
        <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            Gestion des prix
          </h3>
          <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            <input type="hidden" name="showPricesField" value="1" />
            <input
              type="checkbox"
              name="showPrices"
              value="true"
              defaultChecked={initialShowPrices}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                Afficher les prix sur le site
              </span>
              <span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">
                Décoché : « Prix sur devis » côté public (aucun montant dans le HTML).
              </span>
            </span>
          </label>
          <VehiclePricingManager initialData={initialPricingInfo} showExw={false} />
        </div>

        {/* Section Caractéristiques techniques */}
        <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            Caractéristiques techniques
          </h3>
          <VehicleTechnicalSpecsForm
            initialData={initialTechnicalInfo}
            showFcrEligibility={false}
          />
        </div>
      </div>
    )
  }

  return null
}
