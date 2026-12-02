"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Plus, Search } from "lucide-react"
import { cn } from "@/lib/utils"

type CreatableComboboxProps = {
  name?: string
  options: string[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  required?: boolean
  disabled?: boolean
  allowCreate?: boolean
  createLabel?: (query: string) => string
  /** Retourne la valeur canonique à sélectionner (ex. nom normalisé en BDD). */
  onCreate?: (value: string) => Promise<string | void> | string | void
  className?: string
}

export function CreatableCombobox({
  name,
  options,
  value,
  onChange,
  placeholder = "Sélectionner ou taper...",
  searchPlaceholder = "Rechercher...",
  required = false,
  disabled = false,
  allowCreate = true,
  createLabel = (q) => `Ajouter « ${q} »`,
  onCreate,
  className,
}: CreatableComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [creating, setCreating] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const normalizedOptions = React.useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const opt of options) {
      const label = opt.trim()
      if (!label) continue
      const key = label.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      list.push(label)
    }
    return list.sort((a, b) => a.localeCompare(b, "fr"))
  }, [options])

  const filtered = React.useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return normalizedOptions
    return normalizedOptions.filter((opt) => opt.toLowerCase().includes(term))
  }, [normalizedOptions, query])

  const exactMatch = normalizedOptions.some(
    (opt) => opt.toLowerCase() === query.trim().toLowerCase()
  )
  const canCreate =
    allowCreate && query.trim().length > 0 && !exactMatch && !disabled

  React.useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery("")
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  React.useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  const pick = (next: string) => {
    onChange(next)
    setOpen(false)
    setQuery("")
  }

  const handleCreate = async () => {
    const next = query.trim()
    if (!next || creating) return
    setCreating(true)
    try {
      const created = await onCreate?.(next)
      pick(typeof created === "string" && created.trim() ? created.trim() : next)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={cn(
          "flex h-11 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-4 text-left text-sm text-slate-900 outline-none transition-all focus:border-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#5A6A8F]",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <span className={cn("truncate", !value && "text-slate-400 dark:text-slate-500")}>
          {value || placeholder}
        </span>
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
          <div className="border-b border-slate-200 p-2 dark:border-slate-700">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    if (canCreate) {
                      void handleCreate()
                    } else if (filtered[0]) {
                      pick(filtered[0])
                    }
                  }
                }}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 text-sm outline-none focus:border-[#3E4E6F] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            {canCreate && (
              <button
                type="button"
                disabled={creating}
                onClick={() => void handleCreate()}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold text-[#3E4E6F] hover:bg-[#3E4E6F]/10 disabled:opacity-50 dark:text-[#8A9AC0]"
              >
                <Plus className="h-4 w-4 shrink-0" />
                {creating ? "Ajout..." : createLabel(query.trim())}
              </button>
            )}

            {filtered.length === 0 && !canCreate ? (
              <p className="px-3 py-6 text-center text-sm text-slate-500">
                Aucun résultat
              </p>
            ) : (
              filtered.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => pick(option)}
                  className={cn(
                    "flex w-full items-center rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-700",
                    value.toLowerCase() === option.toLowerCase() &&
                      "bg-slate-100 font-medium dark:bg-slate-700"
                  )}
                >
                  {value.toLowerCase() === option.toLowerCase() && (
                    <Check className="mr-2 h-4 w-4 text-[#3E4E6F]" />
                  )}
                  {option}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
