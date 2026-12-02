"use client"

import { Languages } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface TranslateFieldButtonProps {
  fieldName: string
  translateAction: (formData: FormData) => Promise<void>
  fieldLabel?: string
}

export function TranslateFieldButton({ fieldName, translateAction, fieldLabel }: TranslateFieldButtonProps) {
  const [isTranslating, setIsTranslating] = useState(false)

  async function handleTranslate() {
    setIsTranslating(true)
    
    const toastId = toast.loading("Traduction en cours...", {
      description: fieldLabel ? `Traduction du ${fieldLabel}` : "Veuillez patienter",
    })

    try {
      const form = document.getElementById("main-form") as HTMLFormElement
      if (!form) {
        toast.error("Formulaire introuvable", { id: toastId })
        return
      }

      const field = form.querySelector(`[name="${fieldName}"]`) as HTMLInputElement | HTMLTextAreaElement
      if (!field) {
        toast.error("Champ introuvable", { id: toastId })
        return
      }

      const fieldValue = field.value.trim()
      if (!fieldValue) {
        toast.warning("Champ vide", { 
          id: toastId,
          description: "Veuillez remplir le champ français avant de traduire"
        })
        return
      }

      const formData = new FormData()
      formData.append(fieldName, fieldValue)

      await translateAction(formData)
      
      toast.success("Traduction terminée", {
        id: toastId,
        description: fieldLabel 
          ? `Le ${fieldLabel} a été traduit avec succès en anglais et en arabe`
          : "Les traductions ont été mises à jour",
      })
      
      // Recharger la page pour afficher les traductions après un court délai
      setTimeout(() => {
        window.location.reload()
      }, 1000)
    } catch (error: any) {
      console.error("Translation error:", error)
      toast.error("Erreur lors de la traduction", {
        id: toastId,
        description: error?.message || "Une erreur est survenue. Veuillez réessayer.",
      })
    } finally {
      setIsTranslating(false)
    }
  }

  return (
    <button
      type="button"
      className="h-10 w-10 p-0 inline-flex items-center justify-center border border-purple-300 dark:border-purple-700 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/30 hover:border-purple-400 dark:hover:border-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      title={`Traduire ${fieldName}`}
      onClick={handleTranslate}
      disabled={isTranslating}
    >
      <Languages className="h-4 w-4 text-purple-600 dark:text-purple-400" />
    </button>
  )
}

