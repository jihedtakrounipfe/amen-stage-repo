"use server"

import { translateText } from "@/lib/gemini"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"

export async function translateFrToEnAr(params: {
  businessUnit: BusinessUnit
  module: "cms" | "vehicles"
  frText: string
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(
      user.id,
      `${params.businessUnit.toLowerCase()}:${params.module}:update`
    )

    // Si le texte est vide, retourner des valeurs vides
    if (!params.frText || params.frText.trim().length === 0) {
      return { success: true, en: "", ar: "" }
    }

    // Traduire en parallèle avec gestion d'erreur individuelle
    const [enResult, arResult] = await Promise.allSettled([
      translateText({
        text: params.frText,
        sourceLang: "fr",
        targetLang: "en",
      }),
      translateText({
        text: params.frText,
        sourceLang: "fr",
        targetLang: "ar",
      }),
    ])

    const en = enResult.status === "fulfilled" ? enResult.value : params.frText
    const ar = arResult.status === "fulfilled" ? arResult.value : params.frText

    // Logger les erreurs si elles se produisent
    if (enResult.status === "rejected") {
      console.error("Error translating to English:", enResult.reason)
    }
    if (arResult.status === "rejected") {
      console.error("Error translating to Arabic:", arResult.reason)
    }

    return { success: true, en, ar }
  } catch (error: any) {
    console.error("Error in translateFrToEnAr:", error)
    // En cas d'erreur, retourner le texte original pour éviter de perdre les données
    return { 
      success: false, 
      en: params.frText, 
      ar: params.frText,
      error: error?.message || "Erreur lors de la traduction"
    }
  }
}



