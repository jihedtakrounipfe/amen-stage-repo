/**
 * Fonctions d'import et d'extraction IA pour les véhicules
 */

import { analyzeDocumentOCR } from "./gemini"
import { TechnicalInfo, PricingInfo } from "./vehicle-helpers"

export interface ExtractedVehicleData {
  // Métadonnées
  brand?: string
  model?: string
  year?: number
  version?: string
  
  // Caractéristiques techniques
  technicalInfo?: Partial<TechnicalInfo>
  
  // Informations de prix
  pricingInfo?: Partial<PricingInfo>
  
  // Métadonnées d'extraction
  confidence: number
  extractedFields: string[]
  rawText?: string
}

/**
 * Extrait les spécifications d'un véhicule depuis un document (PDF/image) en utilisant l'IA
 */
export async function extractVehicleSpecsFromDocument(
  documentUrl: string
): Promise<ExtractedVehicleData> {
  try {
    const modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash"
    
    // Prompt structuré pour extraire les informations de véhicule
    const prompt = `Analyse ce document (fiche technique, catalogue, ou document de spécifications de véhicule) et extrais toutes les informations suivantes au format JSON structuré :

{
  "brand": "Marque du véhicule",
  "model": "Modèle du véhicule",
  "year": Année du modèle (nombre),
  "version": "Nom de la version/finition (ex: Active, Premium, Sport)",
  "technicalInfo": {
    "general": {
      "weight": Poids en kg,
      "dimensions": {
        "length": Longueur en mm,
        "width": Largeur en mm,
        "height": Hauteur en mm,
        "wheelbase": Empattement en mm
      }
    },
    "engine": {
      "type": "Type de moteur (essence, diesel, électrique, hybride, phev)",
      "displacement": Cylindrée en cm³,
      "cylinders": Nombre de cylindres,
      "power": Puissance en CV ou kW,
      "torque": Couple en Nm,
      "fuelConsumption": {
        "urban": Consommation urbaine L/100km,
        "combined": Consommation mixte L/100km,
        "electric": Consommation électrique kWh/100km
      },
      "co2Emissions": Émissions CO2 en g/km
    },
    "transmission": {
      "type": "Type de transmission (Manuelle, Automatique, CVT)",
      "gears": Nombre de rapports,
      "driveType": "Type de traction (2WD, 4WD, AWD)"
    },
    "performance": {
      "topSpeed": Vitesse max en km/h,
      "acceleration0to100": Accélération 0-100 km/h en secondes
    },
    "body": {
      "type": "Type de carrosserie (Berline, SUV, Coupé, etc.)",
      "doors": Nombre de portes,
      "seats": Nombre de places
    },
    "electric": {
      "batteryCapacity": Capacité batterie en kWh,
      "batteryType": "Type de batterie",
      "range": {
        "wltp": Autonomie WLTP en km
      },
      "chargingTime": {
        "slow": Temps charge lente en heures,
        "rapid": Temps charge rapide en minutes
      },
      "motorPower": Puissance moteur en kW,
      "motorTorque": Couple moteur en Nm
    }
  },
  "pricingInfo": {
    "exwPrice": Prix EXW,
    "fobPrice": Prix FOB,
    "cifPrice": Prix CIF
  }
}

Extrais uniquement les informations présentes dans le document. Si une information n'est pas disponible, utilise null pour ce champ.
Retourne UNIQUEMENT le JSON, sans texte supplémentaire.`

    // Analyser le document avec Gemini
    const analysis = await analyzeDocumentOCR(documentUrl)
    
    // Essayer de parser le JSON de la réponse
    let extractedData: any = {}
    let confidence = 0.7 // Confiance par défaut
    
    if (typeof analysis === 'object' && analysis !== null) {
      // Si l'analyse retourne déjà un objet structuré
      if (analysis.brand || analysis.model) {
        extractedData = analysis
        confidence = 0.8
      } else if (analysis.rawText) {
        // Essayer d'extraire le JSON du texte brut
        try {
          const jsonMatch = analysis.rawText.match(/\{[\s\S]*\}/)
          if (jsonMatch) {
            extractedData = JSON.parse(jsonMatch[0])
            confidence = 0.75
          }
        } catch (e) {
          console.error("Error parsing JSON from raw text:", e)
        }
      }
    } else if (typeof analysis === 'string') {
      try {
        // Essayer de parser directement
        extractedData = JSON.parse(analysis)
        confidence = 0.8
      } catch (e) {
        // Essayer d'extraire le JSON du texte
        const jsonMatch = analysis.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          try {
            extractedData = JSON.parse(jsonMatch[0])
            confidence = 0.75
          } catch (e2) {
            console.error("Error parsing JSON:", e2)
          }
        }
      }
    }

    // Extraire la liste des champs extraits
    const extractedFields: string[] = []
    if (extractedData.brand) extractedFields.push('brand')
    if (extractedData.model) extractedFields.push('model')
    if (extractedData.year) extractedFields.push('year')
    if (extractedData.version) extractedFields.push('version')
    if (extractedData.technicalInfo) extractedFields.push('technicalInfo')
    if (extractedData.pricingInfo) extractedFields.push('pricingInfo')

    // Ajuster la confiance selon le nombre de champs extraits
    if (extractedFields.length < 3) {
      confidence = 0.5
    } else if (extractedFields.length >= 5) {
      confidence = 0.85
    }

    return {
      brand: extractedData.brand,
      model: extractedData.model,
      year: extractedData.year ? parseInt(String(extractedData.year)) : undefined,
      version: extractedData.version,
      technicalInfo: extractedData.technicalInfo || {},
      pricingInfo: extractedData.pricingInfo || {},
      confidence,
      extractedFields,
      rawText: typeof analysis === 'string' ? analysis : analysis?.rawText,
    }
  } catch (error: any) {
    console.error("Error extracting vehicle specs from document:", error)
    return {
      confidence: 0,
      extractedFields: [],
      rawText: error.message,
    }
  }
}
