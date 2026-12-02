/**
 * Interfaces et helpers pour la gestion avancée des véhicules
 */

// ============================================================================
// INTERFACES
// ============================================================================

export interface PricingInfo {
  exwPrice: number; // Prix EXW (fournisseur)
  fobFees: {
    freightToPort?: number;
    portHandling?: number;
    documentation?: number;
    other?: number;
  };
  fobPrice: number; // Prix FOB direct ou calculé automatiquement
  cifFees: {
    oceanFreight?: number;
    insurance?: number;
    other?: number;
  };
  cifPrice: number; // Prix CIF Rades, Tunisie direct ou calculé automatiquement
  margin?: number; // Marge (usage interne, non affichée au client)
  additionalFees: Array<{
    id: string;
    label: string;
    amount: number;
    description?: string;
  }>;
  tunisianFees: {
    customsClearance?: number;
    customsDuty?: number; // Saisie manuelle
    vat?: number; // Saisie manuelle
    homologation?: number;
    miscellaneous?: number;
    total?: number; // Calculé
  };
  // Frais tunisiens par régime (coût complet en TND)
  tunisianFeesByRegime?: {
    fcrRs?: {
      totalCostTND?: number; // Coût complet en TND
      showToClient?: boolean; // Afficher au client tunisien
    };
    fcrTun?: {
      totalCostTND?: number;
      showToClient?: boolean;
    };
    treEvPhev?: {
      totalCostTND?: number; // Pour voitures EV ou PHEV (TRE)
      showToClient?: boolean;
    };
    famille?: {
      totalCostTND?: number;
      showToClient?: boolean;
    };
  };
  customsRegime?: 'FCR' | 'FAMILY_PROGRAM';
  estimatedGrossProfit?: number;
  sellingPrice?: number;
}

export interface MediaItem {
  id: string; // ID unique généré côté client
  type: 'image' | 'video';
  url: string; // URL Vercel Blob
  thumbnail?: string; // Pour vidéos (généré automatiquement)
  caption?: string;
  order: number;
  isPrimary: boolean;
}

export interface TechnicalInfo {
  // Informations générales
  general?: {
    brand?: string;
    model?: string;
    year?: number;
    registrationYear?: number; // Année d'immatriculation
    vin?: string;
    chassisNumber?: string;
    registrationNumber?: string;
    countryOfOrigin?: string;
    hsCode?: string;
    weight?: number; // kg
    dimensions?: {
      length?: number; // mm
      width?: number; // mm
      height?: number; // mm
      wheelbase?: number; // mm
    };
  };

  // Moteur
  engine?: {
    type?: string; // Essence, Diesel, Électrique, Hybride, PHEV, REEV
    displacement?: number; // cm³ (ex: 1498, 1998) — pas en litres
    cylinders?: number;
    power?: number; // CV ou kW
    powerRPM?: number; // RPM
    torque?: number; // Nm
    torqueRPM?: number; // RPM
    fuelType?: string;
    fuelConsumption?: {
      urban?: number; // L/100km
      extraUrban?: number; // L/100km
      combined?: number; // L/100km
      electric?: number; // kWh/100km (pour véhicules électriques/hybrides)
    };
    emissionStandard?: string; // Euro 6, etc.
    co2Emissions?: number; // g/km
    // Pour PHEV (Plug-in Hybrid Electric Vehicle)
    hybridMode?: {
      electricRange?: number; // km en mode électrique pur
      combinedPower?: number; // kW (moteur thermique + électrique)
      batteryCapacity?: number; // kWh
    };
    // Pour REEV (Range Extender Electric Vehicle)
    rangeExtender?: {
      extenderType?: string; // Type de prolongateur d'autonomie
      extenderPower?: number; // kW
      fuelTankCapacity?: number; // L
    };
  };

  // Transmission
  transmission?: {
    type?: string; // Manuelle, Automatique, CVT
    gears?: number;
    driveType?: string; // 2WD, 4WD, AWD
    differential?: string;
  };

  // Performance
  performance?: {
    topSpeed?: number; // km/h
    acceleration0to100?: number; // secondes
    brakingDistance?: number; // mètres
  };

  // Carrosserie
  body?: {
    type?: string; // Berline, SUV, Coupé, etc.
    doors?: number;
    seats?: number;
    color?: string;
    paintType?: string; // Métallisé, Mat, etc.
    availableColors?: string[]; // Palette de couleurs disponibles
    interiorColor?: string; // Couleur intérieure
  };

  // Suspension et freinage
  suspension?: {
    front?: string;
    rear?: string;
  };
  brakes?: {
    front?: string; // Disques ventilés, etc.
    rear?: string;
    abs?: boolean;
    ebd?: boolean; // Electronic Brake Distribution
    esp?: boolean; // Electronic Stability Program
  };

  // Équipements
  equipment?: {
    safety?: string[]; // Airbags, ABS, ESP, etc.
    comfort?: string[]; // Climatisation, sièges chauffants, etc.
    multimedia?: string[]; // Radio, GPS, Bluetooth, etc.
    exterior?: string[]; // Phares LED, toit ouvrant, etc.
    interior?: string[]; // Cuir, bois, etc.
  };

  // Systèmes embarqués et ADAS (Advanced Driver Assistance Systems)
  onboardSystems?: {
    // Systèmes de sécurité active
    adas?: {
      adaptiveCruiseControl?: boolean; // Régulateur adaptatif
      laneKeepingAssist?: boolean; // Aide au maintien de voie
      blindSpotMonitoring?: boolean; // Détection d'angle mort
      rearCrossTrafficAlert?: boolean; // Alerte trafic arrière
      forwardCollisionWarning?: boolean; // Avertissement collision avant
      autonomousEmergencyBraking?: boolean; // Freinage d'urgence automatique
      trafficSignRecognition?: boolean; // Reconnaissance panneaux
      driverAttentionMonitoring?: boolean; // Surveillance conducteur
      parkingAssist?: {
        front?: boolean;
        rear?: boolean;
        surround?: boolean; // Caméras 360°
        automatic?: boolean; // Stationnement automatique
      };
      nightVision?: boolean; // Vision nocturne
      headUpDisplay?: boolean; // Affichage tête haute
    };
    // Infotainment et connectivité
    infotainment?: {
      screenSize?: number; // pouces
      screenType?: string; // LCD, OLED, etc.
      operatingSystem?: string; // Android Auto, Apple CarPlay, etc.
      wirelessCharging?: boolean; // Charge sans fil smartphone
      usbPorts?: number; // Nombre de ports USB
      usbType?: string; // USB-A, USB-C
      wifi?: boolean; // WiFi intégré
      hotspot?: boolean; // Point d'accès WiFi
      voiceControl?: boolean; // Contrôle vocal
      gestureControl?: boolean; // Contrôle gestuel
      appIntegration?: string[]; // Applications intégrées
      soundSystem?: {
        brand?: string; // Harman Kardon, Bose, etc.
        speakers?: number; // Nombre d'enceintes
        subwoofer?: boolean;
        amplifier?: number; // W
      };
    };
    // Confort et climatisation
    climateControl?: {
      type?: string; // Manuelle, Automatique, Bi-zone, Tri-zone, Quad-zone
      rearControls?: boolean; // Contrôles arrière
      airQuality?: boolean; // Filtre qualité d'air
      ionizer?: boolean; // Ioniseur
      heatedSeats?: {
        front?: boolean;
        rear?: boolean;
        steeringWheel?: boolean;
      };
      ventilatedSeats?: {
        front?: boolean;
        rear?: boolean;
      };
      massageSeats?: boolean; // Sièges massants
      sunroof?: {
        type?: string; // Toit ouvrant, panoramique, etc.
        electric?: boolean;
      };
    };
    // Éclairage
    lighting?: {
      headlights?: string; // Halogène, Xenon, LED, Matrix LED, Laser
      adaptive?: boolean; // Phares adaptatifs
      cornering?: boolean; // Éclairage virage
      daytimeRunning?: boolean; // Feux de jour
      ambient?: boolean; // Éclairage d'ambiance
      color?: string; // Couleur éclairage d'ambiance
    };
    // Confort de conduite
    drivingComfort?: {
      airSuspension?: boolean; // Suspension pneumatique
      adaptiveSuspension?: boolean; // Suspension adaptative
      driveModes?: string[]; // Eco, Sport, Comfort, etc.
      keylessEntry?: boolean; // Entrée sans clé
      keylessStart?: boolean; // Démarrage sans clé
      handsFreeTrunk?: boolean; // Hayon mains libres
      powerTailgate?: boolean; // Hayon électrique
      powerSlidingDoors?: boolean; // Portes coulissantes électriques (monospace)
    };
  };

  // Pneus et jantes
  wheels?: {
    frontTires?: string; // Ex: 225/45 R17
    rearTires?: string;
    frontRims?: string;
    rearRims?: string;
    spareTire?: boolean;
  };

  // Électricité et batteries (pour véhicules électriques/hybrides)
  electric?: {
    batteryCapacity?: number; // kWh
    batteryType?: string; // Lithium-ion, LFP, NMC, etc.
    batteryVoltage?: number; // V
    batteryWarranty?: {
      years?: number;
      kilometers?: number;
      minCapacity?: number; // % de capacité minimale garantie
    };
    range?: {
      wltp?: number; // km (cycle WLTP)
      city?: number; // km (conduite urbaine)
      highway?: number; // km (autoroute)
      combined?: number; // km (mixte)
    };
    chargingTime?: {
      slow?: number; // heures (AC 3.7kW)
      medium?: number; // heures (AC 7.4kW)
      fast?: number; // heures (AC 11kW ou 22kW)
      rapid?: number; // minutes (DC 50kW+)
      ultraRapid?: number; // minutes (DC 150kW+)
    };
    chargingPort?: string; // Type de connecteur (Type 2, CCS, CHAdeMO, etc.)
    chargingPower?: {
      ac?: number; // kW (charge AC max)
      dc?: number; // kW (charge DC max)
    };
    motorPower?: number; // kW
    motorTorque?: number; // Nm
    motorType?: string; // Synchrone, Asynchrone, etc.
    numberOfMotors?: number; // Nombre de moteurs électriques
    driveType?: string; // RWD, FWD, AWD
    regenerativeBraking?: boolean;
    onePedalDriving?: boolean; // Conduite à une pédale
  };

  // Éligibilités
  eligibility?: {
    eligibleFCR?: boolean;
    eligibleFamilyProgram?: boolean;
    isHybrid?: boolean;
    isElectric?: boolean;
    isPlugInHybrid?: boolean;
    isRangeExtender?: boolean; // REEV
    isMildHybrid?: boolean; // MHEV (Mild Hybrid Electric Vehicle)
  };

  // Garantie
  warranty?: {
    years?: number;
    kilometers?: number;
    type?: string; // Constructeur, Concessionnaire, etc.
  };

  // Historique (pour véhicules d'occasion)
  history?: {
    previousOwners?: number;
    accidentHistory?: boolean;
    serviceHistory?: boolean;
    lastServiceDate?: string; // ISO date
    lastServiceMileage?: number;
  };

  // Détails supplémentaires
  additionalDetails?: {
    // Capacités
    capacities?: {
      fuelTank?: number; // L
      trunk?: number; // L (volume coffre)
      maxPayload?: number; // kg (charge utile max)
      towingCapacity?: number; // kg (capacité remorquage)
    };
    // Consommables et entretien
    maintenance?: {
      serviceInterval?: number; // km
      oilCapacity?: number; // L
      tirePressure?: {
        front?: number; // bar
        rear?: number; // bar
      };
    };
    // Certifications et normes
    certifications?: {
      euroStandard?: string; // Euro 6, Euro 7, etc.
      emissionClass?: string; // Classe d'émission
      noiseLevel?: number; // dB
      safetyRating?: string; // Euro NCAP (5 étoiles, etc.)
    };
    // Options et finitions
    trim?: string; // Niveau de finition
    packages?: string[]; // Packages optionnels
    specialEdition?: boolean; // Édition limitée
    specialFeatures?: string[]; // Caractéristiques spéciales
  };
}

// Interface pour les versions de véhicules
export interface VehicleVersionData {
  id: string;
  brand: string;
  model: string;
  year: number | null;
  version: string;
  description?: string | null;
  basePrice: number;
  currency: string;
  /** Médias propres à la version ; le véhicule sert de repli quand c'est vide. */
  images?: MediaItem[] | null;
  technicalInfo?: Partial<TechnicalInfo> | null;
  pricingInfo?: Partial<PricingInfo> | null;
  sourceDocument?: string | null;
  importedAt?: Date | null;
  importMetadata?: {
    confidence?: number;
    source?: 'pdf' | 'image' | 'manual';
    extractedFields?: string[];
    manualReview?: boolean;
  } | null;
  isActive: boolean;
  isTemplate: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Génère un ID unique côté client
 */
export function generateMediaId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback pour navigateurs plus anciens
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Calcule les prix FOB, CIF et totaux à partir des données de pricing
 */
export function calculatePricing(pricingInfo: Partial<PricingInfo>): PricingInfo {
  const exwPrice = pricingInfo.exwPrice || 0;
  
  // Si prix FOB direct fourni, l'utiliser, sinon calculer
  let fobPrice: number;
  if (pricingInfo.fobPrice !== undefined && pricingInfo.fobPrice > 0) {
    fobPrice = pricingInfo.fobPrice;
  } else {
    // Calculer FOB à partir des frais
    const fobFees = pricingInfo.fobFees || {};
    const fobFeesTotal = 
      (fobFees.freightToPort || 0) +
      (fobFees.portHandling || 0) +
      (fobFees.documentation || 0) +
      (fobFees.other || 0);
    fobPrice = exwPrice + fobFeesTotal;
  }
  
  // Si prix CIF direct fourni, l'utiliser, sinon calculer
  let cifPrice: number;
  if (pricingInfo.cifPrice !== undefined && pricingInfo.cifPrice > 0) {
    cifPrice = pricingInfo.cifPrice;
  } else {
    // Calculer CIF à partir des frais
    const cifFees = pricingInfo.cifFees || {};
    const cifFeesTotal = 
      (cifFees.oceanFreight || 0) +
      (cifFees.insurance || 0) +
      (cifFees.other || 0);
    cifPrice = fobPrice + cifFeesTotal;
  }
  
  // Calculer frais supplémentaires
  const additionalFeesTotal = (pricingInfo.additionalFees || []).reduce(
    (sum, fee) => sum + (fee.amount || 0),
    0
  );
  
  // Calculer frais tunisiens total
  const tunisianFees = pricingInfo.tunisianFees || {};
  const tunisianFeesTotal = 
    (tunisianFees.customsClearance || 0) +
    (tunisianFees.customsDuty || 0) +
    (tunisianFees.vat || 0) +
    (tunisianFees.homologation || 0) +
    (tunisianFees.miscellaneous || 0);
  
  // Calculer gain brut estimé
  const sellingPrice = pricingInfo.sellingPrice || 0;
  const totalCost = cifPrice + additionalFeesTotal;
  const estimatedGrossProfit = sellingPrice > 0 ? sellingPrice - totalCost : undefined;
  
  return {
    exwPrice,
    fobFees: pricingInfo.fobFees || {},
    fobPrice,
    cifFees: pricingInfo.cifFees || {},
    cifPrice,
    margin: pricingInfo.margin,
    additionalFees: pricingInfo.additionalFees || [],
    tunisianFees: {
      ...tunisianFees,
      total: tunisianFeesTotal,
    },
    tunisianFeesByRegime: pricingInfo.tunisianFeesByRegime,
    customsRegime: pricingInfo.customsRegime,
    estimatedGrossProfit,
    sellingPrice: sellingPrice || undefined,
  };
}

/**
 * Parse les médias depuis différents formats (legacy ou nouveau)
 */
export function parseMediaItems(images: any): MediaItem[] {
  if (!images) return [];
  
  // Si c'est déjà un tableau de MediaItem
  if (Array.isArray(images) && images.length > 0) {
    const first = images[0];
    if (typeof first === 'object' && 'id' in first && 'type' in first) {
      // Format nouveau - retourner tel quel
      return images as MediaItem[];
    }
    
    // Format legacy - convertir string[] en MediaItem[]
    return images.map((url: string, index: number) => ({
      id: generateMediaId(),
      type: 'image' as const,
      url: String(url),
      order: index,
      isPrimary: index === 0,
    }));
  }
  
  // Si c'est une string, essayer de parser
  if (typeof images === 'string') {
    try {
      const parsed = JSON.parse(images);
      return parseMediaItems(parsed);
    } catch {
      // Si ce n'est pas du JSON, traiter comme une URL unique
      return [{
        id: generateMediaId(),
        type: 'image' as const,
        url: images,
        order: 0,
        isPrimary: true,
      }];
    }
  }
  
  return [];
}

/**
 * Valide la structure de PricingInfo
 */
export function validatePricingInfo(pricingInfo: any): pricingInfo is PricingInfo {
  if (!pricingInfo || typeof pricingInfo !== 'object') return false;
  
  // Vérifier que exwPrice est un nombre positif
  if (typeof pricingInfo.exwPrice !== 'number' || pricingInfo.exwPrice < 0) {
    return false;
  }
  
  // Les autres champs sont optionnels mais doivent être du bon type s'ils existent
  if (pricingInfo.fobPrice !== undefined && typeof pricingInfo.fobPrice !== 'number') {
    return false;
  }
  if (pricingInfo.cifPrice !== undefined && typeof pricingInfo.cifPrice !== 'number') {
    return false;
  }
  
  return true;
}

/**
 * Valide la structure de MediaItem
 */
export function validateMediaItem(item: any): item is MediaItem {
  if (!item || typeof item !== 'object') return false;
  
  return (
    typeof item.id === 'string' &&
    (item.type === 'image' || item.type === 'video') &&
    typeof item.url === 'string' &&
    typeof item.order === 'number' &&
    typeof item.isPrimary === 'boolean'
  );
}

/**
 * Valide la structure de TechnicalInfo
 */
export function validateTechnicalInfo(techInfo: any): techInfo is TechnicalInfo {
  if (!techInfo || typeof techInfo !== 'object') return false;
  // Tout est optionnel, donc on accepte n'importe quel objet
  return true;
}

/**
 * Formate un prix pour l'affichage
 */
export function formatPrice(price: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

/**
 * Fusion profonde de deux objets
 */
function deepMerge(target: any, source: any): any {
  const output = { ...target };
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  return output;
}

/**
 * Vérifie si une valeur est un objet (pas un tableau, pas null)
 */
function isObject(item: any): boolean {
  return item && typeof item === 'object' && !Array.isArray(item);
}

/**
 * Fusionne les données d'une version avec les surcharges d'un véhicule
 */
export function mergeVehicleData(
  versionData: VehicleVersionData | null,
  vehicleOverrides: {
    technicalInfo?: Partial<TechnicalInfo>;
    pricingInfo?: Partial<PricingInfo>;
    price?: number;
  }
): {
  technicalInfo: TechnicalInfo;
  pricingInfo: PricingInfo;
  effectivePrice: number;
} {
  const baseTechnicalInfo = versionData?.technicalInfo || {};
  const basePricingInfo = versionData?.pricingInfo || {};
  
  // Fusion profonde des objets
  const mergedTechnicalInfo = deepMerge(baseTechnicalInfo, vehicleOverrides.technicalInfo || {});
  const mergedPricingInfo = deepMerge(basePricingInfo, vehicleOverrides.pricingInfo || {});
  
  return {
    technicalInfo: mergedTechnicalInfo as TechnicalInfo,
    pricingInfo: mergedPricingInfo as PricingInfo,
    effectivePrice: vehicleOverrides.price || versionData?.basePrice || 0,
  };
}

/**
 * Récupère un véhicule avec ses données de version fusionnées
 */
export async function getVehicleWithVersion(vehicleId: string) {
  const { prisma } = await import('@/lib/prisma');
  
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    include: { versionRef: true }
  });

  if (!vehicle) return null;

  // Convertir la version Prisma en VehicleVersionData
  const versionData = vehicle.versionRef ? {
    id: vehicle.versionRef.id,
    brand: vehicle.versionRef.brand,
    model: vehicle.versionRef.model,
    year: vehicle.versionRef.year,
    version: vehicle.versionRef.version,
    description: vehicle.versionRef.description,
    basePrice: vehicle.versionRef.basePrice,
    currency: vehicle.versionRef.currency,
    images: parseMediaItems(vehicle.versionRef.images),
    technicalInfo: vehicle.versionRef.technicalInfo as Partial<TechnicalInfo> | null,
    pricingInfo: vehicle.versionRef.pricingInfo as Partial<PricingInfo> | null,
    sourceDocument: vehicle.versionRef.sourceDocument,
    importedAt: vehicle.versionRef.importedAt,
    importMetadata: vehicle.versionRef.importMetadata as any,
    isActive: vehicle.versionRef.isActive,
    isTemplate: vehicle.versionRef.isTemplate,
    createdAt: vehicle.versionRef.createdAt,
    updatedAt: vehicle.versionRef.updatedAt,
  } : null;

  // Fusionner les données
  const mergedData = mergeVehicleData(
    versionData,
    {
      technicalInfo: vehicle.technicalInfo as Partial<TechnicalInfo> | undefined,
      pricingInfo: vehicle.pricingInfo as Partial<PricingInfo> | undefined,
      price: vehicle.price,
    }
  );

  return {
    ...vehicle,
    effectiveTechnicalInfo: mergedData.technicalInfo,
    effectivePricingInfo: mergedData.pricingInfo,
    effectivePrice: mergedData.effectivePrice,
  };
}

/**
 * Valide les données d'une version de véhicule
 */
export function validateVehicleVersionData(data: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.brand || typeof data.brand !== 'string' || data.brand.trim() === '') {
    errors.push('La marque est requise');
  }

  if (!data.model || typeof data.model !== 'string' || data.model.trim() === '') {
    errors.push('Le modèle est requis');
  }

  if (!data.version || typeof data.version !== 'string' || data.version.trim() === '') {
    errors.push('Le nom de la version est requis');
  }

  if (typeof data.basePrice !== 'number' || data.basePrice <= 0) {
    errors.push('Le prix de base doit être un nombre positif');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Récupère les versions disponibles pour un modèle donné
 */
export async function getVersionsByModel(
  brand: string,
  model: string,
  year?: number | null
): Promise<VehicleVersionData[]> {
  const { prisma } = await import('@/lib/prisma');
  const { normalizeVehicleKey, vehicleKeyEquals } = await import('@/lib/vehicle-model-key');

  const normalizedBrand = normalizeVehicleKey(brand);
  const normalizedModel = normalizeVehicleKey(model);
  if (!normalizedBrand || !normalizedModel) return [];

  const yearFilter = year !== undefined && year !== null ? { year } : {};
  const orderBy = [{ year: 'desc' as const }, { version: 'asc' as const }];

  let versions = await prisma.vehicleVersion.findMany({
    where: {
      brand: normalizedBrand,
      model: normalizedModel,
      ...yearFilter,
      isActive: true,
    },
    orderBy,
  });

  // Repli tolérant : d'anciennes lignes peuvent différer par la casse ou les espaces.
  if (versions.length === 0) {
    const candidates = await prisma.vehicleVersion.findMany({
      where: { ...yearFilter, isActive: true },
      orderBy,
    });
    versions = candidates.filter(
      v => vehicleKeyEquals(v.brand, normalizedBrand) && vehicleKeyEquals(v.model, normalizedModel)
    );
  }

  return versions.map(v => ({
    id: v.id,
    brand: v.brand,
    model: v.model,
    year: v.year,
    version: v.version,
    description: v.description,
    basePrice: v.basePrice,
    currency: v.currency,
    images: parseMediaItems(v.images),
    technicalInfo: v.technicalInfo as Partial<TechnicalInfo> | null,
    pricingInfo: v.pricingInfo as Partial<PricingInfo> | null,
    sourceDocument: v.sourceDocument,
    importedAt: v.importedAt,
    importMetadata: v.importMetadata as any,
    isActive: v.isActive,
    isTemplate: v.isTemplate,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  }));
}

/**
 * Galerie d'une version :
 * 1) photos de la version sélectionnée si présentes
 * 2) sinon photos de la version principale
 * 3) sinon photos du véhicule (repli)
 */
export function resolveVersionGalleryImages(options: {
  selectedVersion?: VehicleVersionData | null
  versions: VehicleVersionData[]
  primaryVersionId?: string | null
  vehicleImages?: MediaItem[] | any
}): MediaItem[] {
  const {
    selectedVersion,
    versions,
    primaryVersionId,
    vehicleImages,
  } = options

  const selectedImages = sortMediaByOrder(
    parseMediaItems(selectedVersion?.images)
  ).filter((m) => m.type === "image" && m.url)
  if (selectedImages.length > 0) return selectedImages

  const resolvedPrimaryId =
    (primaryVersionId && versions.some((v) => v.id === primaryVersionId)
      ? primaryVersionId
      : null) ||
    versions.find((v) =>
      parseMediaItems(v.images).some((m) => m.type === "image" && m.url)
    )?.id ||
    versions[0]?.id ||
    null

  const primaryVersion = resolvedPrimaryId
    ? versions.find((v) => v.id === resolvedPrimaryId)
    : undefined

  if (primaryVersion && primaryVersion.id !== selectedVersion?.id) {
    const primaryImages = sortMediaByOrder(
      parseMediaItems(primaryVersion.images)
    ).filter((m) => m.type === "image" && m.url)
    if (primaryImages.length > 0) return primaryImages
  }

  // Si la version sélectionnée EST la principale mais sans photos → véhicule
  return sortMediaByOrder(parseMediaItems(vehicleImages)).filter(
    (m) => m.type === "image" && m.url
  )
}

/**
 * Garantit une image principale pour le catalogue :
 * - 1 seule image → automatiquement principale
 * - plusieurs sans principale → première image devient principale
 * - sinon conserve le choix admin (étoile)
 */
export function ensurePrimaryMedia(media: MediaItem[]): MediaItem[] {
  if (!media.length) return media

  const imageItems = media.filter((m) => m.type === "image")
  if (imageItems.length === 0) {
    return media.map((m) => ({ ...m, isPrimary: false }))
  }

  if (imageItems.length === 1) {
    const onlyId = imageItems[0].id
    return media.map((m) => ({ ...m, isPrimary: m.id === onlyId }))
  }

  const primaryImage = imageItems.find((m) => m.isPrimary)
  if (primaryImage) {
    // Une seule primaire, et uniquement parmi les images
    return media.map((m) => ({
      ...m,
      isPrimary: m.id === primaryImage.id,
    }))
  }

  const fallbackId = sortMediaByOrder(imageItems)[0].id
  return media.map((m) => ({ ...m, isPrimary: m.id === fallbackId }))
}

/**
 * Extrait les URLs d'images — l'image principale (catalogue) en premier
 */
export function isHostedVehicleImageUrl(url: string | null | undefined): boolean {
  if (!url) return false
  if (url.startsWith("/")) return true
  try {
    return new URL(url).hostname.endsWith("public.blob.vercel-storage.com")
  } catch {
    return false
  }
}

export function getImageUrls(images: any): string[] {
  const media = ensurePrimaryMedia(sortMediaByOrder(parseMediaItems(images)))
  const imageItems = media.filter(
    (m) => m.type === "image" && typeof m.url === "string" && m.url.length > 0
  )
  const primary = imageItems.find((m) => m.isPrimary)
  const rest = imageItems.filter((m) => !m.isPrimary)
  return [...(primary ? [primary] : []), ...rest].map((m) => m.url)
}

export function getHostedImageUrls(images: any): string[] {
  return getImageUrls(images).filter(isHostedVehicleImageUrl)
}

/**
 * URL de couverture catalogue (image marquée principale, sinon première)
 */
export function getCatalogCoverUrl(images: any): string | null {
  const urls = getImageUrls(images)
  return urls[0] || null
}

export function getHostedCatalogCoverUrl(images: any): string | null {
  return getHostedImageUrls(images)[0] || null
}

/**
 * Photo catalogue d'un véhicule neuf :
 * uniquement l'image principale de la version principale (versionRef).
 * Occasion / sans version → images du véhicule.
 */
export function getVehicleCatalogCoverUrl(vehicle: {
  condition?: string | null
  images?: any
  versionId?: string | null
  versionRef?: { images?: any } | null
}): string | null {
  const isNeuf = vehicle.condition === "neuf" || !vehicle.condition
  if (isNeuf && vehicle.versionRef) {
    return getCatalogCoverUrl(vehicle.versionRef.images)
  }
  if (isNeuf && vehicle.versionId && !vehicle.versionRef) {
    // version liée mais non incluse dans la requête → repli véhicule
    return getCatalogCoverUrl(vehicle.images)
  }
  return getCatalogCoverUrl(vehicle.images)
}

/**
 * Prix FOB / CIF à afficher : priorité au pricingInfo saisi en admin
 */
export function getDisplayFobCif(vehicle: {
  price: number
  pricingInfo?: Partial<PricingInfo> | null
}): { fobPrice: number; cifPrice: number } {
  const pricing = vehicle.pricingInfo || null
  const fobPrice =
    pricing?.fobPrice && pricing.fobPrice > 0
      ? pricing.fobPrice
      : vehicle.price > 0
        ? vehicle.price
        : 0
  const cifPrice =
    pricing?.cifPrice && pricing.cifPrice > 0
      ? pricing.cifPrice
      : fobPrice > 0
        ? Math.round(fobPrice * 1.05)
        : 0
  return { fobPrice, cifPrice }
}

/**
 * Normalise une cylindrée vers cm³.
 * Les seeds/anciennes fiches stockaient parfois des litres (1.5, 2.0).
 */
export function normalizeDisplacementCc(value: unknown): number | null {
  if (value == null || value === "") return null

  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    // < 20 → très probablement des litres (1.5, 2.0)
    if (value > 0 && value < 20) return Math.round(value * 1000)
    return Math.round(value)
  }

  if (typeof value === "string") {
    const trimmed = value.trim()
    const match = trimmed.match(/(\d+(?:[.,]\d+)?)/)
    if (!match) return null
    const n = parseFloat(match[1].replace(",", "."))
    if (!Number.isFinite(n) || n <= 0) return null
    const lower = trimmed.toLowerCase()
    if (lower.includes("l") && !lower.includes("cm")) return Math.round(n * 1000)
    if (n > 0 && n < 20 && !lower.includes("cm")) return Math.round(n * 1000)
    return Math.round(n)
  }

  return null
}

/** Affichage cylindrée : toujours en cm³ */
export function formatDisplacement(value: unknown): string | null {
  const cc = normalizeDisplacementCc(value)
  if (cc == null) return null
  return `${cc} cm³`
}

/**
 * Extrait l'image principale depuis un tableau de médias
 */
export function getPrimaryMedia(media: MediaItem[]): MediaItem | null {
  const normalized = ensurePrimaryMedia(media)
  const primary = normalized.find((m) => m.isPrimary && m.type === "image")
  if (primary) return primary
  const images = normalized.filter((m) => m.type === "image")
  if (images.length > 0) return images[0]
  return null
}

/**
 * Trie les médias par ordre
 */
export function sortMediaByOrder(media: MediaItem[]): MediaItem[] {
  return [...media].sort((a, b) => a.order - b.order);
}

/**
 * Calcule le prix minimum à partir d'une liste de versions
 */
export function getMinPriceFromVersions(versions: VehicleVersionData[]): number {
  if (versions.length === 0) return 0;
  return Math.min(...versions.map(v => {
    const pricing = calculatePricing(v.pricingInfo || { exwPrice: v.basePrice });
    return pricing.cifPrice || v.basePrice;
  }));
}

export type VersionPriceRange = {
  fobMin: number
  fobMax: number
  cifMin: number
  cifMax: number
}

/** Fourchette FOB/CIF à partir des versions actives (style Alibaba). */
export function getPriceRangeFromVersions(
  versions: VehicleVersionData[]
): VersionPriceRange | null {
  if (versions.length === 0) return null

  const pairs = versions.map((v) => {
    const pricing = calculatePricing(
      (v.pricingInfo as Partial<PricingInfo> | undefined) || { exwPrice: v.basePrice }
    )
    const fob =
      pricing.fobPrice && pricing.fobPrice > 0
        ? pricing.fobPrice
        : v.basePrice > 0
          ? v.basePrice * 0.88
          : 0
    const cif =
      pricing.cifPrice && pricing.cifPrice > 0 ? pricing.cifPrice : v.basePrice
    return { fob, cif }
  })

  return {
    fobMin: Math.min(...pairs.map((p) => p.fob)),
    fobMax: Math.max(...pairs.map((p) => p.fob)),
    cifMin: Math.min(...pairs.map((p) => p.cif)),
    cifMax: Math.max(...pairs.map((p) => p.cif)),
  }
}

/** true si min et max diffèrent (afficher « X – Y »). */
export function isPriceRange(min: number, max: number): boolean {
  return Number.isFinite(min) && Number.isFinite(max) && Math.round(min) !== Math.round(max)
}

/**
 * Interprète showPrices (boolean Prisma, 0/1 MySQL, string).
 * Par défaut visible si la valeur est absente (rétrocompat).
 */
export function isShowPricesEnabled(value: unknown): boolean {
  return value !== false && value !== 0 && value !== "0" && value !== "false"
}

/**
 * Lit showPrices en SQL brut (indépendant d’un client Prisma parfois obsolète sous Windows).
 */
export async function fetchShowPricesMap(ids: string[]): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>()
  if (ids.length === 0) return map

  const { prisma } = await import("@/lib/prisma")
  const { Prisma } = await import("@prisma/client")

  const rows = await prisma.$queryRaw<Array<{ id: string; showPrices: number | boolean }>>`
    SELECT id, showPrices FROM vehicles WHERE id IN (${Prisma.join(ids)})
  `

  for (const row of rows) {
    map.set(row.id, isShowPricesEnabled(row.showPrices))
  }
  return map
}

/** showPrices d’un seul véhicule (requête paramétrée, plus fiable que IN). */
export async function getVehicleShowPrices(id: string): Promise<boolean> {
  const { prisma } = await import("@/lib/prisma")
  const rows = await prisma.$queryRaw<Array<{ showPrices: number | boolean }>>`
    SELECT showPrices FROM vehicles WHERE id = ${id} LIMIT 1
  `
  if (!rows[0]) return true
  return isShowPricesEnabled(rows[0].showPrices)
}

/** Écrit showPrices en SQL brut (évite Unknown argument si le client Prisma est obsolète). */
export async function setVehicleShowPrices(id: string, showPrices: boolean): Promise<void> {
  const { prisma } = await import("@/lib/prisma")
  await prisma.$executeRaw`
    UPDATE vehicles
    SET showPrices = ${showPrices ? 1 : 0}, updatedAt = NOW(3)
    WHERE id = ${id}
  `
}

/** Retire les montants des versions avant envoi au client (évite fuite HTML/JS). */
export function stripVersionPrices<T extends VehicleVersionData>(versions: T[]): T[] {
  return versions.map((v) => ({
    ...v,
    basePrice: 0,
    pricingInfo: null,
  }))
}
