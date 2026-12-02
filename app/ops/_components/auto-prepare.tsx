"use client"

import { useEffect, useState } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { isReady, prepareForOffline, readReady } from "./offline-store"

/**
 * Préparation hors réseau automatique (écran Vendre) : dès que la tournée est démarrée ou qu'un chargement est reçu,
 * le téléphone garde tout pour les zones sans réseau. Discret : une petite ligne d'état.
 */
export function AutoPrepare({ stamp }: { stamp: string }) {
  const [state, setState] = useState<"idle" | "busy" | "ready" | "failed">("idle")
  useEffect(() => {
    if (isReady(readReady(), stamp)) {
      setState("ready")
      return
    }
    if (!navigator.onLine) return
    setState("busy")
    prepareForOffline(stamp)
      .then((result) => setState(result ? "ready" : "failed"))
      .catch(() => setState("failed"))
  }, [stamp])
  if (state === "idle") return null
  return (
    <p className={`flex items-center gap-1.5 text-xs font-medium ${state === "failed" ? "text-amber-700" : "text-emerald-700"}`}>
      {state === "busy" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
      {state === "busy" ? "Préparation pour les zones sans réseau…" : state === "ready" ? "Prêt pour les zones sans réseau" : "Préparation hors réseau impossible pour l’instant (réessai à la prochaine ouverture)"}
    </p>
  )
}
