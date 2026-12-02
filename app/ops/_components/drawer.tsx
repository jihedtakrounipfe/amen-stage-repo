"use client"

import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Eye, FileText, Pencil, Plus, Wallet, X } from "lucide-react"

const TRIGGER_ICONS = { wallet: Wallet, "file-text": FileText, eye: Eye, edit: Pencil, plus: Plus } as const

type DrawerApi = { close: () => void }
const DrawerContext = createContext<DrawerApi | null>(null)

/** Permet à un formulaire placé dans un panneau de le refermer après succès. */
export function useDrawer() {
  return useContext(DrawerContext)
}

const TRIGGER: Record<"primary" | "secondary" | "ghost" | "danger", string> = {
  primary: "bg-violet-600 text-white shadow-sm shadow-violet-600/20 hover:bg-violet-700",
  secondary: "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 hover:text-slate-900",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100",
}

/**
 * Panneau latéral (bas d'écran sur mobile) qui contient un formulaire.
 * Remplace les formulaires affichés en permanence sous les tableaux.
 */
export function OpsDrawer({
  label,
  title,
  description,
  children,
  variant = "primary",
  size = "md",
  icon = "plus",
  wide,
  full,
  iconOnly,
}: {
  label: string
  title?: string
  description?: string
  children: React.ReactNode
  variant?: "primary" | "secondary" | "ghost" | "danger"
  /** « lg » : gros bouton pleine largeur sur téléphone (écrans du vendeur). */
  size?: "md" | "sm" | "lg"
  icon?: "plus" | "edit" | "none"
  wide?: boolean
  /** Presque tout l'écran sur ordinateur (saisie en tableau). */
  full?: boolean
  /** Bouton-icône carré (le libellé devient la bulle d'aide). */
  iconOnly?: keyof typeof TRIGGER_ICONS
}) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = previous
    }
  }, [open])

  const sizeClass =
    size === "sm"
      ? "min-h-9 gap-1.5 rounded-lg px-3 text-xs"
      : size === "lg"
        ? "min-h-14 w-full gap-2 rounded-2xl px-6 text-base sm:w-auto"
        : "min-h-10 gap-2 rounded-xl px-4 text-sm"
  const Icon = icon === "plus" ? Plus : icon === "edit" ? Pencil : null

  return (
    <>
      {iconOnly ? (
        (() => {
          const Glyph = TRIGGER_ICONS[iconOnly]
          return (
            <button
              type="button"
              onClick={() => setOpen(true)}
              title={label}
              aria-label={label}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${TRIGGER[variant]}`}
            >
              <Glyph className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )
        })()
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center justify-center font-semibold transition ${sizeClass} ${TRIGGER[variant]}`}
        >
          {Icon ? <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} strokeWidth={2.4} /> : null}
          {label}
        </button>
      )}
      {mounted && open
        ? createPortal(
            <DrawerContext.Provider value={{ close }}>
              <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-label={title || label}>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={close}
                  className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-in fade-in"
                />
                <div
                  className={`relative mt-auto flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:mt-0 sm:h-full sm:max-h-none sm:rounded-none sm:rounded-l-3xl ${
                    full ? "sm:max-w-[min(1500px,97vw)]" : wide ? "sm:max-w-2xl" : "sm:max-w-lg"
                  } animate-in slide-in-from-bottom sm:slide-in-from-right`}
                >
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 sm:py-5">
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-slate-900">{title || label}</h2>
                      {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
                    </div>
                    <button
                      type="button"
                      onClick={close}
                      className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Fermer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto px-5 py-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:px-6">{children}</div>
                </div>
              </div>
            </DrawerContext.Provider>,
            document.body,
          )
        : null}
    </>
  )
}
