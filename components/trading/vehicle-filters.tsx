"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Filter, X, ChevronDown, ChevronUp } from "lucide-react"
import { resolveDisplayCurrency, isSupportedCurrency, type SupportedCurrency } from "@/lib/currency"
import { formatUsdAsClientCurrency } from "@/lib/money"

interface VehicleFiltersProps {
  brands: { brand: string }[]
  models: { model: string; brand: string }[]
  transmissions: { transmission: string | null }[]
  colors: { color: string | null }[]
  fuelTypes: { value: string; label: string }[]
  sortOptions: { value: string; label: string }[]
  searchParams: Record<string, string | undefined>
  /** FCR = régime neuf ; masqué sur le catalogue occasion. */
  showFcrFilter?: boolean
}

export function VehicleFilters({
  brands,
  models,
  transmissions,
  colors,
  fuelTypes,
  sortOptions,
  searchParams,
  showFcrFilter = true,
}: VehicleFiltersProps) {
  const router = useRouter()
  const t = useTranslations('vehicles.filters')
  const tVehicles = useTranslations('vehicles')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [selectedBrand, setSelectedBrand] = useState(searchParams.brand || "all")
  const [locale, setLocale] = useState<string>("fr")
  const [effectiveCurrency, setEffectiveCurrency] = useState<SupportedCurrency>("USD")
  const [usdToTargetRate, setUsdToTargetRate] = useState<number>(1)
  const hideMileage = searchParams.condition === "neuf"
  const fcrFilterVisible = showFcrFilter && searchParams.condition !== "occasion"
  
  // Palette de couleurs avec traductions
  const colorPalette = [
    { nameKey: "black", value: "Noir", hex: "#000000" },
    { nameKey: "white", value: "Blanc", hex: "#FFFFFF" },
    { nameKey: "gray", value: "Gris", hex: "#808080" },
    { nameKey: "silver", value: "Argent", hex: "#C0C0C0" },
    { nameKey: "blue", value: "Bleu", hex: "#0066CC" },
    { nameKey: "red", value: "Rouge", hex: "#CC0000" },
    { nameKey: "green", value: "Vert", hex: "#00CC00" },
    { nameKey: "yellow", value: "Jaune", hex: "#FFCC00" },
    { nameKey: "orange", value: "Orange", hex: "#FF6600" },
    { nameKey: "beige", value: "Beige", hex: "#F5F5DC" },
    { nameKey: "brown", value: "Marron", hex: "#8B4513" },
    { nameKey: "purple", value: "Violet", hex: "#800080" },
  ]
  
  const [formData, setFormData] = useState({
    search: searchParams.search || "",
    brand: searchParams.brand || "all",
    model: searchParams.model || "all",
    fuelType: searchParams.fuelType || "all",
    transmission: searchParams.transmission || "all",
    color: searchParams.color || "all",
    condition: searchParams.condition || "all",
    minPrice: searchParams.minPrice || "",
    maxPrice: searchParams.maxPrice || "",
    minYear: searchParams.minYear || "",
    maxYear: searchParams.maxYear || "",
    minMileage: searchParams.minMileage || "",
    maxMileage: searchParams.maxMileage || "",
    minDisplacement: searchParams.minDisplacement || "",
    eligibleFCR: searchParams.eligibleFCR === "true",
    eligibleFamilyProgram: false,
    origin: searchParams.origin || "all",
    sortBy: searchParams.sortBy || "newest",
  })

  // Resolve display currency from cookies (DISPLAY_CURRENCY overrides) and fetch USD->target rate
  useEffect(() => {
    const getCookie = (name: string) =>
      document.cookie
        .split("; ")
        .find((row) => row.startsWith(`${name}=`))
        ?.split("=")[1]

    const cookieLocale = getCookie("NEXT_LOCALE") || "fr"
    setLocale(cookieLocale)

    const cookieCurrency = (getCookie("DISPLAY_CURRENCY") || "").toUpperCase()
    const resolved = resolveDisplayCurrency({
      locale: cookieLocale,
      cookieCurrency: isSupportedCurrency(cookieCurrency) ? cookieCurrency : null,
    })

    // Always hit API; it will fallback to USD safely if provider/env is missing.
    fetch(`/api/fx?to=${encodeURIComponent(resolved)}`)
      .then((r) => r.json())
      .then((data: { target?: string; rate?: number }) => {
        const tgt = (data?.target || "USD").toUpperCase()
        const rate = typeof data?.rate === "number" ? data.rate : 1
        const effective: SupportedCurrency = isSupportedCurrency(tgt) ? tgt : "USD"
        setEffectiveCurrency(effective)
        setUsdToTargetRate(Number.isFinite(rate) && rate > 0 ? rate : 1)
      })
      .catch(() => {
        setEffectiveCurrency("USD")
        setUsdToTargetRate(1)
      })
  }, [])

  // Filtrer les modèles par marque sélectionnée
  const filteredModels = selectedBrand !== "all"
    ? models.filter((m) => m.brand.toLowerCase() === selectedBrand.toLowerCase())
    : models

  const activeFiltersCount = Object.entries(formData).filter(([key, value]) => {
    if (key === "search") return value !== ""
    if (key === "eligibleFCR") return value === true
    if (key === "eligibleFamilyProgram") return false
    if (key === "condition" || key === "model" || key === "origin") return value && value !== "all"
    if (hideMileage && (key === "minMileage" || key === "maxMileage")) return false
    if (key === "minPrice" || key === "maxPrice" || key === "minYear" || key === "maxYear" || 
        key === "minMileage" || key === "maxMileage" || key === "minDisplacement") {
      return value !== ""
    }
    return value && value !== "all" && value !== "newest"
  }).length

  // Mettre à jour les modèles quand la marque change
  useEffect(() => {
    if (formData.brand !== selectedBrand) {
      setSelectedBrand(formData.brand)
      setFormData((prev) => ({ ...prev, model: "all" })) // Réinitialiser le modèle
    }
  }, [formData.brand, selectedBrand])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    
    if (formData.search) params.set("search", formData.search)
    if (formData.brand !== "all") params.set("brand", formData.brand)
    if (formData.model !== "all") params.set("model", formData.model)
    if (formData.fuelType !== "all") params.set("fuelType", formData.fuelType)
    if (formData.transmission !== "all") params.set("transmission", formData.transmission)
    if (formData.color !== "all") params.set("color", formData.color)
    if (formData.condition !== "all") params.set("condition", formData.condition)
    if (formData.minPrice) params.set("minPrice", formData.minPrice)
    if (formData.maxPrice) params.set("maxPrice", formData.maxPrice)
    if (formData.minYear) params.set("minYear", formData.minYear)
    if (formData.maxYear) params.set("maxYear", formData.maxYear)
    if (!hideMileage) {
      if (formData.minMileage) params.set("minMileage", formData.minMileage)
      if (formData.maxMileage) params.set("maxMileage", formData.maxMileage)
    }
    if (formData.minDisplacement) params.set("minDisplacement", formData.minDisplacement)
    if (formData.eligibleFCR) params.set("eligibleFCR", "true")
    if (formData.origin && formData.origin !== "all") params.set("origin", formData.origin)
    if (formData.sortBy !== "newest") params.set("sortBy", formData.sortBy)

    // Déterminer la page de destination selon la condition
    const condition = formData.condition || searchParams.condition || "neuf"
    const basePath = condition === "occasion" ? "/trading/vehicles/occasion" : "/trading/vehicles/neuf"
    
    // Ne pas inclure condition dans les params car c'est déjà dans l'URL
    if (params.has("condition")) {
      params.delete("condition")
    }
    
    router.push(`${basePath}?${params.toString()}`)
  }

  const handleReset = () => {
    // Rediriger vers la page actuelle sans filtres
    const condition = searchParams.condition || "neuf"
    const basePath = condition === "occasion" ? "/trading/vehicles/occasion" : "/trading/vehicles/neuf"
    router.push(basePath)
  }

  return (
    <>
      {/* Search Bar */}
      <div className="mb-6">
        <form onSubmit={handleSubmit} className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-trading-text-light" />
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder={t('searchPlaceholder')}
              className="pl-10 pr-4 py-2 text-sm bg-trading-bg-card text-trading-text-dark border-gold/20 shadow-md flex-1"
              value={formData.search}
              onChange={(e) => setFormData({ ...formData, search: e.target.value })}
            />
            <Button type="submit" size="default" variant="luxury" className="px-4">
              {t('search')}
            </Button>
          </div>
        </form>
      </div>

      {/* Filters */}
      <div className="mb-12 rounded-lg border border-gold/20 bg-trading-bg-card shadow-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gold font-serif flex items-center gap-2">
            <Filter className="h-5 w-5" />
            {t('title')} {activeFiltersCount > 0 && `(${activeFiltersCount})`}
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium px-3 h-9 bg-trading-bg-card border border-gold/30 text-gold hover:bg-gold/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/20"
            >
              {showAdvanced ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-2" />
                  {t('lessFilters')}
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-2" />
                  {t('moreFilters')}
                </>
              )}
            </button>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium px-2 h-9 bg-trading-bg-card border border-gold/30 text-gold hover:bg-gold/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/20 min-w-[2.5rem]"
                aria-label={t('reset')}
                title={t('reset')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Filtres de base - Visibles par défaut */}
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('brand')}</label>
              <Select
                value={formData.brand}
                onValueChange={(value) => {
                  setFormData({ ...formData, brand: value, model: "all" })
                  setSelectedBrand(value)
                }}
              >
                <SelectTrigger className="trading-select-trigger text-trading-text-dark border-gold/20">
                  <SelectValue placeholder={t('allBrands')} />
                </SelectTrigger>
                <SelectContent className="trading-select-content">
                  <SelectItem value="all">{t('allBrands')}</SelectItem>
                  {brands.map((v) => (
                    <SelectItem key={v.brand} value={v.brand}>
                      {v.brand}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('model')}</label>
              <Select
                value={formData.model}
                onValueChange={(value) => setFormData({ ...formData, model: value })}
                disabled={formData.brand === "all"}
              >
                <SelectTrigger className="trading-select-trigger text-trading-text-dark border-gold/20">
                  <SelectValue placeholder={formData.brand === "all" ? t('selectBrandFirst') : t('allModels')} />
                </SelectTrigger>
                <SelectContent className="trading-select-content">
                  <SelectItem value="all">{t('allModels')}</SelectItem>
                  {filteredModels.map((m) => (
                    <SelectItem key={`${m.brand}-${m.model}`} value={m.model}>
                      {m.model}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('sortBy')}</label>
              <Select
                value={formData.sortBy}
                onValueChange={(value) => setFormData({ ...formData, sortBy: value })}
              >
                <SelectTrigger className="trading-select-trigger text-trading-text-dark border-gold/20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="trading-select-content">
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Filtres avancés - Cachés par défaut */}
          {showAdvanced && (
            <>
              {/* Ligne 1: Carburant, État, Transmission */}
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('fuelType')}</label>
                  <Select
                    value={formData.fuelType}
                    onValueChange={(value) => setFormData({ ...formData, fuelType: value })}
                  >
                    <SelectTrigger className="trading-select-trigger text-trading-text-dark border-gold/20">
                      <SelectValue placeholder={t('allTypes')} />
                    </SelectTrigger>
                    <SelectContent className="trading-select-content">
                      <SelectItem value="all">{t('allTypes')}</SelectItem>
                      {fuelTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {(!searchParams.condition || searchParams.condition === "all") && (
                <div>
                  <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('condition')}</label>
                  <Select
                    value={formData.condition}
                    onValueChange={(value) => setFormData({ ...formData, condition: value })}
                  >
                    <SelectTrigger className="trading-select-trigger text-trading-text-dark border-gold/20">
                      <SelectValue placeholder={t('all')} />
                    </SelectTrigger>
                    <SelectContent className="trading-select-content">
                      <SelectItem value="all">{t('all')}</SelectItem>
                      <SelectItem value="neuf">{tVehicles('new')}</SelectItem>
                      <SelectItem value="occasion">{tVehicles('used')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('transmission')}</label>
                  <Select
                    value={formData.transmission}
                    onValueChange={(value) => setFormData({ ...formData, transmission: value })}
                  >
                    <SelectTrigger className="trading-select-trigger text-trading-text-dark border-gold/20">
                      <SelectValue placeholder={t('allTransmissions')} />
                    </SelectTrigger>
                    <SelectContent className="trading-select-content">
                      <SelectItem value="all">{t('allTransmissions')}</SelectItem>
                      {transmissions.map((t) => (
                        t.transmission && (
                          <SelectItem key={t.transmission} value={t.transmission}>
                            {t.transmission}
                          </SelectItem>
                        )
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Sliders Prix et Kilométrage */}
              <div className="grid gap-6 md:grid-cols-2">
                {/* Slider Prix */}
                <div className="p-4 rounded-lg border border-gold/20 bg-trading-gray-light">
                  <label className="block text-sm font-medium text-trading-text-dark mb-4">
                    {(() => {
                      const minUsd = Number(formData.minPrice || 0)
                      const maxUsd = Number(formData.maxPrice || 500000)
                      const showApprox = effectiveCurrency !== "USD"
                      const approx =
                        showApprox
                          ? ` (≈ ${formatUsdAsClientCurrency({
                              amountUsd: minUsd,
                              targetCurrency: effectiveCurrency,
                              locale,
                              usdToTargetRate,
                            })} - ${formatUsdAsClientCurrency({
                              amountUsd: maxUsd,
                              targetCurrency: effectiveCurrency,
                              locale,
                              usdToTargetRate,
                            })})`
                          : ""
                      return `${t('priceRange')}: ${formData.minPrice || 0} - ${formData.maxPrice || 500000} USD${approx}`
                    })()}
                  </label>
                  <div className="flex gap-4">
                    <Input
                      type="number"
                      placeholder={t('minPrice')}
                      className="bg-trading-bg-card text-trading-text-dark border-gold/20 flex-1"
                      value={formData.minPrice}
                      onChange={(e) => setFormData({ ...formData, minPrice: e.target.value })}
                    />
                    <span className="self-center text-trading-text-light">~</span>
                    <Input
                      type="number"
                      placeholder={t('maxPrice')}
                      className="bg-trading-bg-card text-trading-text-dark border-gold/20 flex-1"
                      value={formData.maxPrice}
                      onChange={(e) => setFormData({ ...formData, maxPrice: e.target.value })}
                    />
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="500000"
                    step="1000"
                    value={formData.maxPrice || 500000}
                    onChange={(e) => setFormData({ ...formData, maxPrice: e.target.value })}
                    className="w-full mt-4 h-2 bg-trading-gray rounded-lg appearance-none cursor-pointer accent-gold"
                  />
                </div>

                {/* Slider Kilométrage — uniquement occasion */}
                {!hideMileage && (
                <div className="p-4 rounded-lg border border-gold/20 bg-trading-gray-light">
                  <label className="block text-sm font-medium text-trading-text-dark mb-4">
                    {t('mileageRange')}: {formData.minMileage || 0} - {formData.maxMileage || 300000} km
                  </label>
                  <div className="flex gap-4">
                    <Input
                      type="number"
                      placeholder={t('minPrice')}
                      className="bg-trading-bg-card text-trading-text-dark border-gold/20 flex-1"
                      value={formData.minMileage}
                      onChange={(e) => setFormData({ ...formData, minMileage: e.target.value })}
                    />
                    <span className="self-center text-trading-text-light">~</span>
                    <Input
                      type="number"
                      placeholder={t('maxPrice')}
                      className="bg-trading-bg-card text-trading-text-dark border-gold/20 flex-1"
                      value={formData.maxMileage}
                      onChange={(e) => setFormData({ ...formData, maxMileage: e.target.value })}
                    />
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="300000"
                    step="1000"
                    value={formData.maxMileage || 300000}
                    onChange={(e) => setFormData({ ...formData, maxMileage: e.target.value })}
                    className="w-full mt-4 h-2 bg-trading-gray rounded-lg appearance-none cursor-pointer accent-gold"
                  />
                </div>
                )}
              </div>

              {/* Année et Cylindrée */}
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('minYear')}</label>
                  <Input
                    type="number"
                    placeholder="2000"
                    className="bg-trading-bg-card text-trading-text-dark border-gold/20"
                    value={formData.minYear}
                    onChange={(e) => setFormData({ ...formData, minYear: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-trading-text-dark mb-2">{t('maxYear')}</label>
                  <Input
                    type="number"
                    placeholder="2024"
                    className="bg-trading-bg-card text-trading-text-dark border-gold/20"
                    value={formData.maxYear}
                    onChange={(e) => setFormData({ ...formData, maxYear: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-trading-text-dark mb-2">Cylindrée min. (cm³)</label>
                  <Input
                    type="number"
                    placeholder="0"
                    className="bg-trading-bg-card text-trading-text-dark border-gold/20"
                    value={formData.minDisplacement}
                    onChange={(e) => setFormData({ ...formData, minDisplacement: e.target.value })}
                  />
                </div>
              </div>

              {/* Palette de couleurs */}
              <div>
                <label className="block text-sm font-medium text-trading-text-dark mb-3">{t('color')}</label>
                <div className="flex flex-wrap gap-3">
                  {colorPalette.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, color: formData.color === color.value ? "all" : color.value })}
                      className={`w-12 h-12 rounded-lg border-2 transition-all hover:scale-110 ${
                        formData.color === color.value
                          ? "border-gold shadow-lg shadow-gold/30 scale-110"
                          : "border-gold/20 hover:border-gold/40"
                      }`}
                      style={{ backgroundColor: color.hex }}
                      title={t(`colors.${color.nameKey}`)}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, color: "all" })}
                    className={`w-12 h-12 rounded-lg border-2 flex items-center justify-center text-xs font-medium transition-all hover:scale-110 ${
                      formData.color === "all"
                        ? "border-gold bg-gold/10 text-gold shadow-lg"
                        : "border-gold/20 bg-trading-bg-card text-trading-text-light hover:border-gold/40"
                    }`}
                  >
                    {t('allColors')}
                  </button>
                </div>
              </div>

              {/* Éligibilité FCR — neuf uniquement */}
              {fcrFilterVisible ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="flex items-center space-x-3 p-4 rounded-lg border border-gold/20 bg-trading-gray-light">
                    <input
                      type="checkbox"
                      id="eligibleFCR"
                      checked={formData.eligibleFCR}
                      onChange={(e) => setFormData({ ...formData, eligibleFCR: e.target.checked })}
                      className="h-4 w-4 text-gold border-gold/30 rounded focus:ring-gold"
                    />
                    <label htmlFor="eligibleFCR" className="text-sm font-medium text-trading-text-dark cursor-pointer">
                      {t('eligibleFCR')}
                    </label>
                  </div>
                </div>
              ) : null}

              {/* Origine Asie CN / JP / KR */}
              <div>
                <label className="block text-sm font-medium text-trading-text-dark mb-2">
                  {t.has('origin.label') ? t('origin.label') : 'Origine'}
                </label>
                <Select
                  value={formData.origin || "all"}
                  onValueChange={(value) => setFormData({ ...formData, origin: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t.has('origin.all') ? t('origin.all') : 'Toutes'}</SelectItem>
                    <SelectItem value="CN">{t.has('origin.CN') ? t('origin.CN') : 'Chine'}</SelectItem>
                    <SelectItem value="JP">{t.has('origin.JP') ? t('origin.JP') : 'Japon'}</SelectItem>
                    <SelectItem value="KR">{t.has('origin.KR') ? t('origin.KR') : 'Corée'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {/* Boutons */}
          <div className="flex gap-3 pt-4">
            <Button type="submit" size="default" variant="luxury">
              <Search className="h-4 w-4 mr-2" />
              {t('apply')}
            </Button>
          </div>
        </form>
      </div>
    </>
  )
}

