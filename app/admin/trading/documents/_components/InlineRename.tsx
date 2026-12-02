"use client"

import { useState, useEffect, useRef } from "react"
import { Check, X, Loader2 } from "lucide-react"

interface InlineRenameProps {
  currentName: string
  onSave: (newName: string) => Promise<void>
  onCancel?: () => void
  placeholder?: string
  className?: string
}

export function InlineRename({
  currentName,
  onSave,
  onCancel,
  placeholder = "Nom",
  className = "",
}: InlineRenameProps) {
  const [name, setName] = useState(currentName)
  const [isSaving, setIsSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Focus et sélectionner tout le texte au montage
    if (inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [])

  const handleSave = async () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      if (onCancel) {
        onCancel()
      }
      return
    }

    if (trimmedName === currentName) {
      if (onCancel) {
        onCancel()
      }
      return
    }

    setIsSaving(true)
    try {
      await onSave(trimmedName)
    } catch (error) {
      // L'erreur est gérée par le composant parent
      setName(currentName) // Revenir au nom original en cas d'erreur
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setName(currentName)
    if (onCancel) {
      onCancel()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleSave()
    } else if (e.key === "Escape") {
      e.preventDefault()
      handleCancel()
    }
  }

  return (
    <div className={`flex items-center gap-2 flex-1 min-w-0 ${className}`}>
      <input
        ref={inputRef}
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleSave}
        placeholder={placeholder}
        disabled={isSaving}
        className="flex-1 min-w-0 px-2 py-1 text-sm border border-[#3E4E6F] dark:border-[#5A6A8F] rounded bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3E4E6F] dark:focus:ring-[#5A6A8F] disabled:opacity-50"
      />
      {isSaving ? (
        <div className="p-1 flex-shrink-0" title="Enregistrement en cours...">
          <Loader2 className="h-4 w-4 text-[#3E4E6F] dark:text-[#5A6A8F] animate-spin" />
        </div>
      ) : (
        <>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="p-1 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-colors disabled:opacity-50 flex-shrink-0"
            title="Enregistrer"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            onClick={handleCancel}
            disabled={isSaving}
            className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors disabled:opacity-50 flex-shrink-0"
            title="Annuler"
          >
            <X className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  )
}


