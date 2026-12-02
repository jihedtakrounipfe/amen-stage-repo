"use client"

import { Languages } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface TranslateAllButtonProps {
  translateAction: (formData: FormData) => Promise<void>
}

export function TranslateAllButton({ translateAction }: TranslateAllButtonProps) {
  const [isTranslating, setIsTranslating] = useState(false)

  async function handleTranslateAll(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault()
    e.stopPropagation()
    setIsTranslating(true)

    const toastId = toast.loading("Traduction en cours...", {
      description: "Traduction des champs en cours",
    })

    try {
      const form = document.getElementById("main-form") as HTMLFormElement
      if (!form) {
        toast.error("Formulaire introuvable", { id: toastId })
        return
      }

      const formData = new FormData(form)
      await translateAction(formData)

      toast.success("Traduction terminée", {
        id: toastId,
        description: "Tous les champs ont été traduits avec succès en anglais et en arabe",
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
      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-purple-300 dark:border-purple-700 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/30 hover:border-purple-400 dark:hover:border-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-slate-700 dark:text-slate-200"
      disabled={isTranslating}
      onClick={handleTranslateAll}
    >
      <Languages className="h-4 w-4" />
      {isTranslating ? "Traduction..." : "Traduire FR → EN/AR"}
    </button>
  )
}

