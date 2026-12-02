import { GoogleGenerativeAI } from "@google/generative-ai"

function geminiApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() || ""
}

function requireGeminiApiKey(): string {
  const apiKey = geminiApiKey()
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set")
  }
  return apiKey
}

function getClient(): GoogleGenerativeAI {
  return new GoogleGenerativeAI(requireGeminiApiKey())
}

// Contrat Gemini : x-goog-api-key sur GET /v1beta/models, GET /v1/models
// et POST /{version}/models/{model}:generateContent. Pas de paramètre key.
function geminiAuthHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = {
    "x-goog-api-key": apiKey,
  }
  if (json) {
    headers["Content-Type"] = "application/json"
  }
  return headers
}

function redactSecret(text: string, apiKey: string): string {
  if (!text || !apiKey) return text
  return text.split(apiKey).join("[redacted]")
}

function safeErrorText(error: unknown, apiKey: string): string {
  const message = error instanceof Error ? error.message : ""
  return redactSecret(message, apiKey)
}

// Liste des modèles à essayer dans l'ordre de préférence
// Le SDK @google/generative-ai utilise l'API v1beta
// Les modèles Gemini 1.5 peuvent nécessiter des noms spécifiques
const MODEL_NAMES = [
  "gemini-1.5-flash",
  "gemini-1.5-pro", 
  "gemini-pro",
]

// Cache pour les modèles disponibles (évite de les lister à chaque fois)
let availableModelsCache: string[] | null = null
let modelsCacheTimestamp: number = 0
const MODELS_CACHE_TTL = 60 * 60 * 1000 // 1 heure

// Fonction pour lister les modèles disponibles via l'API REST
async function listAvailableModels(): Promise<string[]> {
  const apiKey = geminiApiKey()
  if (!apiKey) {
    return []
  }

  // Vérifier le cache
  const now = Date.now()
  if (availableModelsCache && (now - modelsCacheTimestamp) < MODELS_CACHE_TTL) {
    return availableModelsCache
  }

  try {
    // Essayer v1beta d'abord (comme le SDK)
    const headers = geminiAuthHeaders(apiKey)
    const url = "https://generativelanguage.googleapis.com/v1beta/models"
    const response = await fetch(url, { headers })
    
    if (response.ok) {
      const data = await response.json()
      const models = data.models
        ?.filter((m: any) => 
          m.supportedGenerationMethods?.includes("generateContent") &&
          m.name?.startsWith("models/")
        )
        ?.map((m: any) => m.name.replace("models/", "")) || []
      
      // Mettre en cache
      availableModelsCache = models
      modelsCacheTimestamp = now
      
      return models
    } else if (response.status === 404) {
      // Essayer v1
      const urlV1 = "https://generativelanguage.googleapis.com/v1/models"
      const responseV1 = await fetch(urlV1, { headers })
      
      if (responseV1.ok) {
        const data = await responseV1.json()
        const models = data.models
          ?.filter((m: any) => 
            m.supportedGenerationMethods?.includes("generateContent") &&
            m.name?.startsWith("models/")
          )
          ?.map((m: any) => m.name.replace("models/", "")) || []
        
        availableModelsCache = models
        modelsCacheTimestamp = now
        
        return models
      }
    }
  } catch (error) {
    console.error("Error listing models:", safeErrorText(error, apiKey) || "Erreur Gemini")
  }
  
  return []
}

// Fonction pour obtenir un modèle disponible
async function getAvailableModel(): Promise<string | null> {
  // Si un modèle est défini dans .env, l'utiliser
  if (process.env.GEMINI_MODEL) {
    return process.env.GEMINI_MODEL
  }

  // Lister les modèles disponibles
  const availableModels = await listAvailableModels()
  
  if (availableModels.length === 0) {
    return null
  }

  // Trouver le premier modèle de notre liste de préférence qui est disponible
  for (const preferredModel of MODEL_NAMES) {
    if (availableModels.includes(preferredModel)) {
      return preferredModel
    }
  }

  // Si aucun modèle préféré n'est disponible, utiliser le premier disponible
  return availableModels[0]
}

// Fonction pour obtenir un modèle (sans test, on essaiera au moment de l'utilisation)
function getModel(modelName?: string) {
  const name = modelName || MODEL_NAMES[0]
  return getClient().getGenerativeModel({ model: name })
}

export async function generateVehicleDescription(
  brand: string,
  model: string,
  year: number,
  technicalInfo?: any
): Promise<string> {
  requireGeminiApiKey()
  try {
    const modelName = process.env.GEMINI_MODEL || MODEL_NAMES[0]
    const model_instance = getModel(modelName)

    const technicalDetails = technicalInfo
      ? `\nInformations techniques: ${JSON.stringify(technicalInfo)}`
      : ""

    const prompt = `Génère une description en français pour un véhicule ${brand} ${model} ${year}.
    Règles strictes :
    - Contenu 100 % technique : motorisation, transmission, puissance, autonomie, équipements, sécurité, dimensions, places.
    - Interdiction absolue de mentionner prix, FOB, CIF, budget, devis, coût, fourchette, USD, EUR, TND, dollar, euro, estimation financière ou comparaison de tarifs.
    - Ton professionnel et factuel, pas marketing financier.
    Maximum 120 mots.${technicalDetails}`

    const result = await model_instance.generateContent(prompt)
    const response = await result.response
    return response.text()
  } catch (error) {
    console.error("Error generating vehicle description:", safeErrorText(error, geminiApiKey()) || "Erreur Gemini")
    throw new Error("Erreur lors de la génération de la description")
  }
}

export async function analyzeDocumentOCR(imageUrl: string): Promise<any> {
  requireGeminiApiKey()
  try {
    const modelName = process.env.GEMINI_MODEL || MODEL_NAMES[0]
    const model_instance = getModel(modelName)

    // Note: gemini-1.5-flash supporte la vision et peut analyser les images
    // Ici, on suppose que l'image est accessible via URL
    const prompt = `Analyse cette image de document et extrais les informations suivantes si présentes:
    - Nom complet
    - Numéro de document
    - Date d'émission
    - Date d'expiration
    - Lieu d'émission
    - Autres informations pertinentes
    
    Retourne les données au format JSON.`

    // Pour une vraie implémentation, il faudrait télécharger l'image et la convertir en base64
    // ou utiliser l'API Vision de Gemini avec l'URL de l'image
    const result = await model_instance.generateContent([prompt, imageUrl])
    const response = await result.response
    const text = response.text()

    // Essayer de parser le JSON de la réponse
    try {
      return JSON.parse(text)
    } catch {
      // Si ce n'est pas du JSON valide, retourner le texte brut
      return { rawText: text }
    }
  } catch (error) {
    console.error("Error analyzing document:", safeErrorText(error, geminiApiKey()) || "Erreur Gemini")
    throw new Error("Erreur lors de l'analyse du document")
  }
}

export async function translateText(params: {
  text: string
  sourceLang: "fr" | "en" | "ar"
  targetLang: "fr" | "en" | "ar"
}): Promise<string> {
  // Vérifier que le texte n'est pas vide
  if (!params.text || params.text.trim().length === 0) {
    return ""
  }

  // Si la langue source et cible sont identiques, retourner le texte tel quel
  if (params.sourceLang === params.targetLang) {
    return params.text
  }

  requireGeminiApiKey()

  // Obtenir un modèle disponible
  const availableModel = await getAvailableModel()
  
  if (!availableModel) {
    // Si aucun modèle n'est disponible, essayer quand même avec l'API REST
    try {
      return await translateTextViaREST(params)
    } catch (error: any) {
      const availableModels = await listAvailableModels()
      const errorMsg = 
        `Aucun modèle Gemini disponible.\n\n` +
        `Modèles disponibles selon l'API: ${availableModels.length > 0 ? availableModels.join(", ") : "Aucun"}\n\n` +
        `Solutions possibles:\n` +
        `1. Vérifiez que votre clé API Gemini est valide dans Google Cloud Console\n` +
        `2. Activez l'API Gemini (Generative Language API) dans Google Cloud Console\n` +
        `3. Vérifiez que votre clé API a les permissions nécessaires\n` +
        `4. Définissez GEMINI_MODEL dans votre .env avec un modèle valide\n` +
        `5. Vérifiez la documentation: https://ai.google.dev/models/gemini\n\n` +
        `Erreur: ${safeErrorText(error, geminiApiKey()) || "Aucun modèle disponible"}`
      throw new Error(errorMsg)
    }
  }

  // Utiliser l'API REST par défaut (plus fiable que le SDK avec v1beta)
  const useRestApi = process.env.GEMINI_USE_REST_API !== "false"
  
  if (useRestApi) {
    try {
      return await translateTextViaREST(params, availableModel)
    } catch (error: any) {
      console.warn("REST API translation failed, falling back to SDK:", safeErrorText(error, geminiApiKey()) || "Erreur Gemini")
      // Continuer avec le SDK
    }
  }

  // Fallback: utiliser le SDK
  const prompt = `Tu es un traducteur professionnel.\n\nSource (${params.sourceLang}) -> Cible (${params.targetLang}).\nConserve le ton et la mise en forme (y compris HTML si présent).\nRéponds uniquement par la traduction, sans explication.\n\nTexte:\n${params.text}`
  
  try {
    const model_instance = getClient().getGenerativeModel({ model: availableModel })
    const result = await model_instance.generateContent(prompt)
    const response = await result.response
    const translatedText = response.text().trim()
    
    // Vérifier que la traduction n'est pas vide
    if (!translatedText) {
      console.warn("Translation returned empty text, returning original")
      return params.text
    }
    
    return translatedText
  } catch (error: any) {
    // Gérer les erreurs spécifiques
    if (error?.message?.includes("API_KEY")) {
      throw new Error("Clé API Gemini invalide ou manquante")
    }
    if (error?.message?.includes("quota") || error?.message?.includes("QUOTA")) {
      throw new Error("Quota API Gemini dépassé. Veuillez réessayer plus tard.")
    }
    if (error?.message?.includes("SAFETY")) {
      throw new Error("Le contenu a été bloqué par les filtres de sécurité")
    }
    if (error?.status === 429) {
      throw new Error("Trop de requêtes. Veuillez patienter avant de réessayer.")
    }
    
    // Si le SDK échoue, essayer l'API REST en dernier recours
    try {
      return await translateTextViaREST(params, availableModel)
    } catch (restError: any) {
      throw new Error(`Erreur de traduction: ${safeErrorText(error, geminiApiKey()) || safeErrorText(restError, geminiApiKey()) || "Erreur inconnue"}`)
    }
  }
}

// Fonction alternative utilisant l'API REST directement
async function translateTextViaREST(
  params: {
    text: string
    sourceLang: "fr" | "en" | "ar"
    targetLang: "fr" | "en" | "ar"
  },
  modelName?: string
): Promise<string> {
  const apiKey = requireGeminiApiKey()

  // Utiliser le modèle fourni ou essayer plusieurs modèles
  const modelsToTry = modelName ? [modelName] : ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-pro"]
  const apiVersions = ["v1beta", "v1"] // Essayer v1beta d'abord (comme le SDK), puis v1
  
  const prompt = `Tu es un traducteur professionnel.\n\nSource (${params.sourceLang}) -> Cible (${params.targetLang}).\nConserve le ton et la mise en forme (y compris HTML si présent).\nRéponds uniquement par la traduction, sans explication.\n\nTexte:\n${params.text}`
  
  for (const apiVersion of apiVersions) {
    for (const model of modelsToTry) {
      try {
        const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${model}:generateContent`
        
        const response = await fetch(url, {
          method: "POST",
          headers: geminiAuthHeaders(apiKey, true),
          body: JSON.stringify({
            contents: [{
              parts: [{ text: prompt }]
            }]
          }),
        })

        if (response.ok) {
          const data = await response.json()
          const translatedText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
          if (translatedText) {
            return translatedText
          }
        } else if (response.status === 404) {
          continue // Essayer le modèle suivant ou la version suivante
        } else {
          const errorData = await response.json().catch(() => ({}))
          // Si ce n'est pas une 404, on peut avoir une autre erreur (quota, sécurité, etc.)
          if (response.status === 403) {
            throw new Error("Clé API Gemini invalide ou permissions insuffisantes")
          }
          if (response.status === 429) {
            throw new Error("Quota API Gemini dépassé. Veuillez réessayer plus tard.")
          }
          // Pour les autres erreurs, continuer à essayer
          console.warn(
            `API Error ${response.status} for ${apiVersion}/${model}:`,
            redactSecret(JSON.stringify(errorData), apiKey),
          )
          continue
        }
      } catch (error: any) {
        // Si c'est une erreur réseau ou autre que 404, relancer
        const safeMessage = safeErrorText(error, apiKey)
        if (!safeMessage.includes("404") && error?.status !== 404) {
          // Si on a déjà essayé tous les modèles et versions, relancer l'erreur
          if (model === modelsToTry[modelsToTry.length - 1] && apiVersion === apiVersions[apiVersions.length - 1]) {
            throw new Error(safeMessage || "Erreur Gemini")
          }
        }
        continue
      }
    }
  }
  
  throw new Error("Aucun modèle disponible via l'API REST")
}


