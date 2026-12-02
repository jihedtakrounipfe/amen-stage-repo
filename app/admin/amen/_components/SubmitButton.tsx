"use client"

import { useFormStatus } from "react-dom"
import { Save, Loader2 } from "lucide-react"

interface SubmitButtonProps {
  label?: string
  icon?: React.ReactNode
  className?: string
}

export function SubmitButton({ 
  label = "Enregistrer", 
  icon,
  className = "inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amen-primary via-amen-primary-dark to-amen-primary-light hover:from-amen-primary-dark hover:via-amen-primary hover:to-amen-primary-dark text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
}: SubmitButtonProps) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Enregistrement...
        </>
      ) : (
        <>
          {icon || <Save className="h-4 w-4" />}
          {label}
        </>
      )}
    </button>
  )
}
