"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { setAllTradingVehiclesShowPrices } from "@/app/actions/vehicle"

type Props = {
  /** true si tous les véhicules TRADING ont actuellement showPrices=true */
  allPricesVisible: boolean
  totalCount: number
}

export function BulkShowPricesToggle({ allPricesVisible, totalCount }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const nextVisible = !allPricesVisible

  const onClick = () => {
    setError(null)
    setMessage(null)
    const label = nextVisible
      ? `Afficher les prix de ${totalCount} véhicule(s) ?`
      : `Masquer les prix de ${totalCount} véhicule(s) sur le site public ?`
    if (!window.confirm(label)) return

    startTransition(async () => {
      const result = await setAllTradingVehiclesShowPrices(nextVisible)
      if (!result.success) {
        setError(result.error || "Erreur")
        return
      }
      setMessage(
        nextVisible
          ? `Prix affichés pour ${result.count ?? totalCount} véhicule(s).`
          : `Prix masqués pour ${result.count ?? totalCount} véhicule(s).`
      )
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-stretch gap-1 sm:items-end">
      <button
        type="button"
        onClick={onClick}
        disabled={pending || totalCount === 0}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : nextVisible ? (
          <Eye className="h-4 w-4" />
        ) : (
          <EyeOff className="h-4 w-4" />
        )}
        {nextVisible ? "Afficher tous les prix" : "Masquer tous les prix"}
      </button>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {allPricesVisible
          ? "Les prix sont visibles sur le site"
          : "Au moins un véhicule a les prix masqués"}
        {totalCount > 0 ? ` · ${totalCount} véhicule(s)` : ""}
      </p>
      {message ? (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">{message}</p>
      ) : null}
      {error ? <p className="text-xs text-red-600 dark:text-red-400">{error}</p> : null}
    </div>
  )
}
