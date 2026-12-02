"use client"

import { useEffect, useState } from "react"
import { Download, X } from "lucide-react"

const KEY = "amen-ops-install"

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

/**
 * Invitation à installer l'application des vendeurs sur l'écran d'accueil.
 * Cachée : dans l'application installée, après installation (ici ou ailleurs), une fois fermée par la croix,
 * et sur ordinateur. Un bouton « Installer » lance l'installation en un geste quand le navigateur le permet.
 */
export function InstallApp() {
  const [visible, setVisible] = useState(false)
  const [prompt, setPrompt] = useState<InstallEvent | null>(null)

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true
    let remembered: string | null = null
    try {
      remembered = localStorage.getItem(KEY)
    } catch {
      // mémoire indisponible : on affiche quand même
    }
    const phone = window.matchMedia("(max-width: 1023px)").matches
    if (standalone) {
      try {
        localStorage.setItem(KEY, "installed")
      } catch {
        // ignoré
      }
    }
    setVisible(!standalone && phone && remembered !== "installed" && remembered !== "hidden")
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallEvent)
      // Le navigateur propose l'installation : l'application n'est donc pas installée (sauf si fermé par la croix).
      if (remembered !== "hidden") setVisible(phone)
    }
    const onInstalled = () => {
      try {
        localStorage.setItem(KEY, "installed")
      } catch {
        // ignoré
      }
      setVisible(false)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  if (!visible) return null

  const hide = () => {
    try {
      localStorage.setItem(KEY, "hidden")
    } catch {
      // ignoré
    }
    setVisible(false)
  }

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-[#0f766e] px-4 py-3 text-sm leading-6 text-white">
      <p className="flex-1">
        {prompt
          ? "Installez Amen sur l’écran d’accueil : l’application des vendeurs, légère et utilisable sans réseau."
          : "Ajoutez Amen sur l’écran d’accueil : menu du navigateur (⋮ dans Chrome), puis « Installer l’application » ou « Ajouter à l’écran d’accueil »."}
      </p>
      {prompt ? (
        <button
          type="button"
          onClick={async () => {
            await prompt.prompt()
            const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" as const }))
            if (choice.outcome === "accepted") hide()
            setPrompt(null)
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#0f766e]"
        >
          <Download className="h-4 w-4" /> Installer
        </button>
      ) : null}
      <button type="button" onClick={hide} className="shrink-0 rounded-full p-1 text-white/80 hover:bg-white/10" aria-label="Ne plus afficher">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
