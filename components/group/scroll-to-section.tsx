"use client"

import { useEffect, type ReactNode } from "react"

/** Scroll vers une section sans ajouter # dans l’URL. */
export function ScrollToSection({
  id,
  className,
  children,
  onNavigate,
}: {
  id: string
  className?: string
  children: ReactNode
  onNavigate?: () => void
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onNavigate?.()
        if (id === "top") {
          window.scrollTo({ top: 0, behavior: "smooth" })
          return
        }
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
      }}
    >
      {children}
    </button>
  )
}

/** Retire #fragment de l’URL au chargement (ex. ancien lien #portails). */
export function StripUrlHash() {
  useEffect(() => {
    if (window.location.hash) {
      const url = window.location.pathname + window.location.search
      window.history.replaceState(null, "", url)
    }
  }, [])

  return null
}

/** Applique langue / direction (RTL) depuis le cookie NEXT_LOCALE. */
export function SyncDocumentLocale() {
  useEffect(() => {
    const savedLocale =
      document.cookie
        .split("; ")
        .find((row) => row.startsWith("NEXT_LOCALE="))
        ?.split("=")[1] || "fr"

    document.documentElement.lang = savedLocale
    document.documentElement.dir = savedLocale === "ar" ? "rtl" : "ltr"
    document.documentElement.classList.add("group-portal-page")

    return () => {
      document.documentElement.classList.remove("group-portal-page")
    }
  }, [])

  return null
}
