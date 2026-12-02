"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Check, ChevronDown, Plus, Search, X } from "lucide-react"
import { QuickProductDialog, QuickSupplierDialog } from "./quick-create"

export type SearchOption = { value: string; label: string; hint?: string | null }

function fold(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

/**
 * Liste déroulante avec recherche. S'utilise dans un formulaire comme un <select name=…>
 * (un champ caché porte la valeur). `onCreate` ajoute « + Créer “…” » en bas de la liste.
 */
export function SearchSelect({
  name,
  options,
  value,
  defaultValue = "",
  onChange,
  placeholder = "Choisir…",
  emptyLabel,
  required,
  onCreate,
  createLabel,
  quickCreate,
  className = "",
}: {
  name?: string
  options: SearchOption[]
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  /** Option « vide » proposée en tête (ex. « Aucun », « Comptoir »). */
  emptyLabel?: string
  required?: boolean
  onCreate?: (query: string) => void
  createLabel?: string
  /** Création rapide intégrée (popup) : l'élément créé est ajouté à la liste et choisi. */
  quickCreate?: "product" | "supplier"
  className?: string
}) {
  const [added, setAdded] = useState<SearchOption[]>([])
  const [creating, setCreating] = useState<string | null>(null)
  const allOptions = useMemo(() => [...options, ...added], [options, added])
  const createAction = onCreate ?? (quickCreate ? (query: string) => setCreating(query) : undefined)
  const createText = createLabel ?? (quickCreate === "product" ? "Nouvel article" : quickCreate === "supplier" ? "Nouveau fournisseur" : "Créer")
  const [inner, setInner] = useState(defaultValue)
  const current = value ?? inner
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  // Placement de la liste : volet du bas sur téléphone, sinon sous (ou au-dessus) du champ, à la hauteur de l'écran.
  const [place, setPlace] = useState<{ sheet: boolean; up: boolean; maxHeight: number }>({ sheet: false, up: false, maxHeight: 360 })

  const selected = allOptions.find((option) => option.value === current)
  const list = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean)
    const rows = words.length ? allOptions.filter((option) => words.every((word) => fold(`${option.label} ${option.hint ?? ""}`).includes(word))) : allOptions
    return emptyLabel && !words.length ? [{ value: "", label: emptyLabel }, ...rows] : rows
  }, [allOptions, query, emptyLabel])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      const target = event.target as Node
      if (box.current?.contains(target) || panel.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [open])

  useLayoutEffect(() => {
    if (!open) return
    const measure = () => {
      const rect = box.current?.getBoundingClientRect()
      const height = window.visualViewport?.height ?? window.innerHeight
      if (window.innerWidth < 640 || !rect) {
        setPlace({ sheet: true, up: false, maxHeight: Math.round(height * 0.8) })
        return
      }
      const below = height - rect.bottom - 12
      const above = rect.top - 12
      const up = below < 300 && above > below
      setPlace({ sheet: false, up, maxHeight: Math.max(180, Math.min(440, up ? above : below)) })
    }
    measure()
    window.addEventListener("resize", measure)
    window.visualViewport?.addEventListener("resize", measure)
    return () => {
      window.removeEventListener("resize", measure)
      window.visualViewport?.removeEventListener("resize", measure)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      setQuery("")
      setActive(0)
      setTimeout(() => input.current?.focus(), 0)
    }
  }, [open])

  const pick = (next: string) => {
    if (value === undefined) setInner(next)
    onChange?.(next)
    setOpen(false)
  }

  return (
    <div ref={box} className={`relative ${className}`}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      {/* Champ requis : un vrai input pour la validation du navigateur. */}
      {required ? <input tabIndex={-1} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0" required value={current} onChange={() => undefined} /> : null}
      <button
        type="button"
        onClick={() => setOpen((state) => !state)}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-white px-3 text-left text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? "" : "text-slate-400"}`}>
          {selected ? selected.label : current === "" && emptyLabel ? emptyLabel : placeholder}
        </span>
        {selected && !required ? (
          <span
            role="button"
            tabIndex={-1}
            onClick={(event) => {
              event.stopPropagation()
              pick("")
            }}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100"
            aria-label="Effacer"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        ) : null}
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open
        ? (() => {
            const create = () => {
              setOpen(false)
              createAction?.(query.trim())
            }
            const content = (
              <div
                ref={panel}
                style={{ maxHeight: place.maxHeight }}
                className={
                  place.sheet
                    ? "flex w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl"
                    : `absolute left-0 right-0 z-[90] flex flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-200 ${place.up ? "bottom-full mb-1" : "top-full mt-1"}`
                }
                onClick={(event) => event.stopPropagation()}
              >
                {place.sheet ? <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-200" aria-hidden /> : null}
                <div className="flex shrink-0 items-center gap-1 border-b border-slate-100 pr-1.5">
                  <label className="relative block min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      ref={input}
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value)
                        setActive(0)
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowDown") {
                          event.preventDefault()
                          setActive((index) => Math.min(index + 1, list.length - 1))
                        } else if (event.key === "ArrowUp") {
                          event.preventDefault()
                          setActive((index) => Math.max(index - 1, 0))
                        } else if (event.key === "Enter") {
                          event.preventDefault()
                          if (list[active]) pick(list[active].value)
                          else if (createAction && query.trim()) create()
                        } else if (event.key === "Escape") setOpen(false)
                      }}
                      placeholder="Rechercher…"
                      className="block min-h-12 w-full border-0 bg-transparent pl-9 pr-3 text-base text-slate-900 outline-none sm:min-h-11 sm:text-sm"
                    />
                  </label>
                  {/* Créer reste à portée de main, même quand la liste est longue. */}
                  {createAction ? (
                    <button type="button" onClick={create} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-violet-50 px-2.5 text-xs font-semibold text-violet-700 hover:bg-violet-100" aria-label={createText}>
                      <Plus className="h-4 w-4" />
                      <span className="hidden sm:inline">Nouveau</span>
                    </button>
                  ) : null}
                  {place.sheet ? (
                    <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label="Fermer">
                      <X className="h-5 w-5" />
                    </button>
                  ) : null}
                </div>
                <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
                  {list.map((option, index) => (
                    <li key={option.value || "__empty"}>
                      <button
                        type="button"
                        onMouseEnter={() => setActive(index)}
                        onClick={() => pick(option.value)}
                        className={`flex w-full items-center gap-2 px-3 text-left ${place.sheet ? "min-h-12 py-2.5 text-[15px]" : "py-2 text-sm"} ${index === active ? "bg-violet-50" : ""}`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-slate-900">{option.label}</span>
                          {option.hint ? <span className="block truncate text-xs text-slate-400">{option.hint}</span> : null}
                        </span>
                        {option.value === current ? <Check className="h-4 w-4 shrink-0 text-violet-600" /> : null}
                      </button>
                    </li>
                  ))}
                  {!list.length ? <li className="px-3 py-3 text-sm text-slate-500">Aucun résultat{createAction && query.trim() ? " : créez-le ci-dessous." : "."}</li> : null}
                </ul>
                {createAction ? (
                  <button
                    type="button"
                    onClick={create}
                    className={`flex w-full shrink-0 items-center gap-2 border-t border-slate-100 bg-white px-3 text-left font-semibold text-violet-700 hover:bg-violet-50 ${
                      place.sheet ? "min-h-14 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-[15px]" : "py-2.5 text-sm"
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                    {createText}
                    {query.trim() ? ` « ${query.trim()} »` : ""}
                  </button>
                ) : null}
              </div>
            )
            if (!place.sheet) return content
            return createPortal(
              <div className="fixed inset-0 z-[95] flex items-end bg-slate-900/40" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
                {content}
              </div>,
              document.body,
            )
          })()
        : null}

      {creating !== null && quickCreate === "product" ? (
        <QuickProductDialog
          initialName={creating}
          onClose={() => setCreating(null)}
          onCreated={(product) => {
            setAdded((current) => [...current, { value: product.id, label: product.name }])
            pick(product.id)
            setCreating(null)
          }}
        />
      ) : null}
      {creating !== null && quickCreate === "supplier" ? (
        <QuickSupplierDialog
          initialName={creating}
          onClose={() => setCreating(null)}
          onCreated={(supplier) => {
            setAdded((current) => [...current, { value: supplier.id, label: supplier.name }])
            pick(supplier.id)
            setCreating(null)
          }}
        />
      ) : null}
    </div>
  )
}
