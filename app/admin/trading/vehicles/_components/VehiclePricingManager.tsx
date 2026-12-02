"use client"

import { useState, useEffect } from "react"
import { PricingInfo, calculatePricing, formatPrice } from "@/lib/vehicle-helpers"

interface VehiclePricingManagerProps {
  initialData?: Partial<PricingInfo>
  /** Afficher le prix EXW (fournisseur). Masqué pour les véhicules d'occasion. */
  showExw?: boolean
}

export function VehiclePricingManager({
  initialData,
  showExw = true,
}: VehiclePricingManagerProps) {
  const [pricing, setPricing] = useState<Partial<PricingInfo>>(initialData || {
    exwPrice: 0,
    fobPrice: 0,
    cifPrice: 0,
    margin: 0,
    fobFees: {},
    cifFees: {},
    additionalFees: [],
    tunisianFees: {},
  })

  const [calculated, setCalculated] = useState<PricingInfo | null>(null)

  // Recalculer à chaque changement
  useEffect(() => {
    const result = calculatePricing(pricing)
    setCalculated(result)
    
    // Mettre à jour le champ hidden
    const hiddenInput = document.getElementById("vehiclePricingInfo") as HTMLInputElement
    if (hiddenInput) {
      hiddenInput.value = JSON.stringify(result)
    }
  }, [pricing])

  const updateField = (path: string, value: any) => {
    setPricing(prev => {
      const newPricing = { ...prev }
      const keys = path.split('.')
      let current: any = newPricing
      
      for (let i = 0; i < keys.length - 1; i++) {
        if (!current[keys[i]]) {
          current[keys[i]] = {}
        }
        current = current[keys[i]]
      }
      
      current[keys[keys.length - 1]] = value === '' ? undefined : Number(value) || 0
      return newPricing
    })
  }


  return (
    <div className="space-y-6">
      {showExw && (
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
            Prix EXW (Fournisseur)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            defaultValue={pricing.exwPrice || 0}
            onChange={(e) => updateField('exwPrice', e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            placeholder="0.00"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Prix Ex Works (EXW) - Prix fournisseur à l&apos;usine
          </p>
        </div>
      )}

      {/* Prix FOB direct */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          Prix FOB
        </label>
        <input
          type="number"
          step="0.01"
          min="0"
          defaultValue={pricing.fobPrice || 0}
          onChange={(e) => updateField('fobPrice', e.target.value)}
          className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          placeholder="0.00"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Prix FOB (Free On Board) - Prix à bord du navire au port de chargement
        </p>
      </div>

      {/* Prix CIF Rades, Tunisie direct */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          Prix CIF Rades, Tunisie
        </label>
        <input
          type="number"
          step="0.01"
          min="0"
          defaultValue={pricing.cifPrice || 0}
          onChange={(e) => updateField('cifPrice', e.target.value)}
          className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          placeholder="0.00"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Prix CIF (Cost, Insurance and Freight) - Prix au port de Rades, Tunisie
        </p>
      </div>

      {/* Marge (champ interne, non visible au client) */}
      <div className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-4">
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          Marge (usage interne)
        </label>
        <input
          type="number"
          step="0.01"
          min="0"
          defaultValue={pricing.margin || 0}
          onChange={(e) => updateField('margin', e.target.value)}
          className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          placeholder="0.00"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Marge estimée (non affichée au client)
        </p>
      </div>

      {/* Estimation frais tunisiens par régime */}
      <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
          Estimation des frais tunisiens par régime (coût complet en TND)
        </h3>
        <div className="space-y-6">
          {/* FCR RS */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
              FCR RS
            </h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Coût complet (TND)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={pricing.tunisianFeesByRegime?.fcrRs?.totalCostTND || 0}
                  onChange={(e) => {
                    setPricing(prev => ({
                      ...prev,
                      tunisianFeesByRegime: {
                        ...prev.tunisianFeesByRegime,
                        fcrRs: {
                          ...prev.tunisianFeesByRegime?.fcrRs,
                          totalCostTND: Number(e.target.value) || 0,
                        },
                      },
                    }))
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Afficher au client tunisien
                </label>
                <div className="flex items-center h-10">
                  <input
                    type="checkbox"
                    defaultChecked={pricing.tunisianFeesByRegime?.fcrRs?.showToClient || false}
                    onChange={(e) => {
                      setPricing(prev => ({
                        ...prev,
                        tunisianFeesByRegime: {
                          ...prev.tunisianFeesByRegime,
                          fcrRs: {
                            ...prev.tunisianFeesByRegime?.fcrRs,
                            showToClient: e.target.checked,
                          },
                        },
                      }))
                    }}
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                  />
                  <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                    Afficher sur le site
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* FCR TUN */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
              FCR TUN
            </h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Coût complet (TND)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={pricing.tunisianFeesByRegime?.fcrTun?.totalCostTND || 0}
                  onChange={(e) => {
                    setPricing(prev => ({
                      ...prev,
                      tunisianFeesByRegime: {
                        ...prev.tunisianFeesByRegime,
                        fcrTun: {
                          ...prev.tunisianFeesByRegime?.fcrTun,
                          totalCostTND: Number(e.target.value) || 0,
                        },
                      },
                    }))
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Afficher au client tunisien
                </label>
                <div className="flex items-center h-10">
                  <input
                    type="checkbox"
                    defaultChecked={pricing.tunisianFeesByRegime?.fcrTun?.showToClient || false}
                    onChange={(e) => {
                      setPricing(prev => ({
                        ...prev,
                        tunisianFeesByRegime: {
                          ...prev.tunisianFeesByRegime,
                          fcrTun: {
                            ...prev.tunisianFeesByRegime?.fcrTun,
                            showToClient: e.target.checked,
                          },
                        },
                      }))
                    }}
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                  />
                  <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                    Afficher sur le site
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* TRE EV ou PHEV */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
              Voiture EV ou PHEV (TRE)
            </h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Coût complet (TND)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={pricing.tunisianFeesByRegime?.treEvPhev?.totalCostTND || 0}
                  onChange={(e) => {
                    setPricing(prev => ({
                      ...prev,
                      tunisianFeesByRegime: {
                        ...prev.tunisianFeesByRegime,
                        treEvPhev: {
                          ...prev.tunisianFeesByRegime?.treEvPhev,
                          totalCostTND: Number(e.target.value) || 0,
                        },
                      },
                    }))
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Afficher au client tunisien
                </label>
                <div className="flex items-center h-10">
                  <input
                    type="checkbox"
                    defaultChecked={pricing.tunisianFeesByRegime?.treEvPhev?.showToClient || false}
                    onChange={(e) => {
                      setPricing(prev => ({
                        ...prev,
                        tunisianFeesByRegime: {
                          ...prev.tunisianFeesByRegime,
                          treEvPhev: {
                            ...prev.tunisianFeesByRegime?.treEvPhev,
                            showToClient: e.target.checked,
                          },
                        },
                      }))
                    }}
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                  />
                  <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                    Afficher sur le site
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* FAMILLE */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
              Voiture par famille
            </h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Coût complet (TND)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={pricing.tunisianFeesByRegime?.famille?.totalCostTND || 0}
                  onChange={(e) => {
                    setPricing(prev => ({
                      ...prev,
                      tunisianFeesByRegime: {
                        ...prev.tunisianFeesByRegime,
                        famille: {
                          ...prev.tunisianFeesByRegime?.famille,
                          totalCostTND: Number(e.target.value) || 0,
                        },
                      },
                    }))
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Afficher au client tunisien
                </label>
                <div className="flex items-center h-10">
                  <input
                    type="checkbox"
                    defaultChecked={pricing.tunisianFeesByRegime?.famille?.showToClient || false}
                    onChange={(e) => {
                      setPricing(prev => ({
                        ...prev,
                        tunisianFeesByRegime: {
                          ...prev.tunisianFeesByRegime,
                          famille: {
                            ...prev.tunisianFeesByRegime?.famille,
                            showToClient: e.target.checked,
                          },
                        },
                      }))
                    }}
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                  />
                  <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                    Afficher sur le site
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Champ hidden pour le formulaire */}
      <input
        type="hidden"
        name="pricingInfo"
        id="vehiclePricingInfo"
        value={calculated ? JSON.stringify(calculated) : ''}
      />
    </div>
  )
}
