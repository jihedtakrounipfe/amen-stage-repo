"use client"

import { useState } from "react"
import { notifyAmenTeam } from "@/app/actions/amen-integration"
import { Mail, CheckCircle2, AlertCircle } from "lucide-react"

interface NotifyAmenButtonProps {
  saleId: string
}

export function NotifyAmenButton({ saleId }: NotifyAmenButtonProps) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  async function handleNotify() {
    setLoading(true)
    setMessage(null)
    try {
      const result = await notifyAmenTeam(saleId)
      if (result.success) {
        setMessage({ type: "success", text: result.message || "Notification envoyée" })
        setTimeout(() => {
          setMessage(null)
        }, 3000)
      } else {
        setMessage({ type: "error", text: result.error || "Erreur lors de l'envoi" })
      }
    } catch (error: any) {
      setMessage({ type: "error", text: error.message || "Erreur lors de l'envoi" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <button
        onClick={handleNotify}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? (
          <>
            <Mail className="h-4 w-4 animate-pulse" />
            Envoi en cours...
          </>
        ) : (
          <>
            <Mail className="h-4 w-4" />
            Notifier Amen Global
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
