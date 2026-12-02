"use client"

import { useEffect } from "react"

/** Retient le dernier affichage choisi (cookie d'un an) pour la prochaine ouverture de la page. */
export function RememberView({ name, value }: { name: string; value: string }) {
  useEffect(() => {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`
  }, [name, value])
  return null
}
