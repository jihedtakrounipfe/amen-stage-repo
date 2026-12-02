"use client"

import { useState } from "react"
import { syncWithAmenGlobal } from "@/app/actions/sale-workflow"
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react"
import { useRouter } from "next/navigation"

interface AmenSyncButtonProps {
  workflowId: string
  currentStep: string
}

export function AmenSyncButton({ workflowId, currentStep }: AmenSyncButtonProps) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const router = useRouter()

  async function handleSync() {
    setLoading(true)
    setMessage(null)
    try {
      const result = await syncWithAmenGlobal(workflowId)
      if (result.success) {
        setMessage({ type: "success", text: result.message || "Synchronisation réussie" })
        setTimeout(() => {
          router.refresh()
        }, 1500)
      } else {
        setMessage({ type: "error", text: result.error || "Erreur lors de la synchronisation" })
      }
    } catch (error: any) {
      setMessage({ type: "error", text: error.message || "Erreur lors de la synchronisation" })
    } finally {
      setLoading(false)
    }
  }

  const canSync = currentStep === "LOGISTICS_STARTED"

  if (!canSync) {
    return (
      <div className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          La synchronisation avec Amen Global est disponible uniquement à l&apos;étape &quot;Logistique démarrée&quot;
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <button
        onClick={handleSync}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? (
          <>
            <RefreshCw className="h-4 w-4 animate-spin" />
            Synchronisation en cours...
          </>
        ) : (
          <>
            <RefreshCw className="h-4 w-4" />
            Synchroniser avec Amen Global
          </>
        )}
      </button>
      {message && (
        <div
          className={`p-3 rounded-lg flex items-center gap-2 ${
            message.type === "success"
              ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
              : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span className="text-sm">{message.text}</span>
        </div>
      )}
    </div>
  )
}

