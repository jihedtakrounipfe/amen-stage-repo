"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/** Recharge les données du serveur à intervalle régulier, seulement quand l'onglet est visible. */
export function LiveRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh()
    }
    const id = window.setInterval(tick, seconds * 1000)
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [router, seconds])
  return null
}
