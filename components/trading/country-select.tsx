"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { ChevronDown, Search } from "lucide-react"
import { countries } from "@/lib/countries"

const options = countries
  .filter((country) => country.code !== "IL")
  .sort((a, b) => a.name.localeCompare(b.name, "fr"))

function flagUrl(code: string) {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`
}

type CountrySelectProps = {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  invalid?: boolean
}

export function CountrySelect({
  id,
  value,
  onChange,
  placeholder = "Sélectionner un pays...",
  required = false,
  invalid = false,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selected = options.find((country) => country.name === value)

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  useEffect(() => {
    if (open) {
      searchRef.current?.focus()
    } else {
      setQuery("")
    }
  }, [open])

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter((country) => country.name.toLowerCase().includes(term))
  }, [query])

  return (
    <div ref={rootRef} className="relative mt-1">
      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-invalid={invalid}
        aria-required={required}
        onClick={() => setOpen((state) => !state)}
        className={`flex h-10 w-full items-center gap-2 rounded-md border-2 bg-trading-bg-card px-3 text-left text-sm text-trading-text-dark outline-none transition-colors hover:border-gold/40 focus:border-gold focus:ring-2 focus:ring-gold/20 ${
          invalid ? "border-red-400" : "border-gold/20"
        }`}
      >
        {selected && (
          <Image
            src={flagUrl(selected.code)}
            alt=""
            width={28}
            height={20}
            unoptimized
            className="h-5 w-7 shrink-0 rounded-sm object-cover"
          />
        )}
        <span className={`min-w-0 flex-1 truncate ${selected ? "" : "text-trading-text-light"}`}>
          {selected ? selected.name : placeholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-trading-text-light" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-md border border-gold/25 bg-trading-bg-card shadow-lg">
          <div className="border-b border-gold/15 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-trading-text-light" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(event) =>
                  setQuery(event.target.value.replace(/[^\p{L}\p{M}\s'-]/gu, ""))
                }
                placeholder="Rechercher un pays..."
                className="h-9 w-full rounded-md border border-gold/20 bg-trading-bg-card pl-8 pr-3 text-sm text-trading-text-dark outline-none placeholder:text-trading-text-light focus:border-gold"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto">
            {results.length === 0 ? (
              <p className="px-3 py-4 text-center text-sm text-trading-text-light">
                Aucun pays trouvé
              </p>
            ) : (
              results.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => {
                    onChange(country.name)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-gold/10 ${
                    country.name === value ? "bg-gold/10" : ""
                  }`}
                >
                  <Image
                    src={flagUrl(country.code)}
                    alt=""
                    width={28}
                    height={20}
                    unoptimized
                    loading="lazy"
                    className="h-5 w-7 shrink-0 rounded-sm object-cover"
                  />
                  <span className="min-w-0 flex-1 truncate text-trading-text-dark">
                    {country.name}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
