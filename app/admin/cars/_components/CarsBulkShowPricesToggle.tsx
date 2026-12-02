"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { setAllAmenCarsShowPrices } from "@/app/actions/amen-cars-vehicle"

export function CarsBulkShowPricesToggle({
  allPricesVisible,
  totalCount,
}: {
  allPricesVisible: boolean
  totalCount: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const nextVisible = !allPricesVisible

  const onClick = () => {
    setError(null)
    setMessage(null)
    const label = nextVisible
      ? `Afficher les prix de ${totalCount} fiche(s) ?`
      : `Masquer les prix de ${totalCount} fiche(s) sur le site public ?`
    if (!window.confirm(label)) return

    startTransition(async () => {
      const result = await setAllAmenCarsShowPrices(nextVisible)
      if (!result.success) {
        setError("Erreur lors de la mise à jour")
        return
      }
      setMessage(
        nextVisible
          ? `Prix affichés pour ${result.count ?? totalCount} fiche(s).`
          : `Prix masqués pour ${result.count ?? totalCount} fiche(s).`,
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
        className="inline-flex items-center justify-center gap-2 border border-[var(--cars-line)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--cars-ink)] transition-colors hover:border-[#E31B23] disabled:opacity-50 dark:bg-[#111]"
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
      <p className="text-xs text-[var(--cars-muted)]">
        {allPricesVisible ? "Prix visibles sur le site" : "Au moins une fiche masque le prix"}
        {totalCount > 0 ? ` · ${totalCount} fiche(s)` : ""}
      </p>
      {message ? <p className="text-xs text-emerald-600">{message}</p> : null}
      {error ? <p className="text-xs text-[#E31B23]">{error}</p> : null}
    </div>
  )
}
