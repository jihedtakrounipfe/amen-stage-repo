"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { ChevronDown, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  phoneCodes,
  findCountryByDialInput,
  splitDialFromNumber,
  type PhoneCodeOption,
} from "@/lib/phone-codes"

function flagUrl(code: string) {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`
}

/** Garde uniquement chiffres et espaces (contrôle de saisie téléphone). */
export function sanitizePhoneNumber(value: string) {
  return value.replace(/[^\d\s]/g, "").replace(/\s{2,}/g, " ")
}

export function countPhoneDigits(value: string) {
  return value.replace(/\D/g, "").length
}

type PhoneFieldProps = {
  id?: string
  countryCode: string
  onCountryCodeChange: (value: string) => void
  number: string
  onNumberChange: (value: string) => void
  codeLabel: string
  numberPlaceholder: string
  required?: boolean
  invalid?: boolean
}

export function PhoneField({
  id = "phone",
  countryCode,
  onCountryCodeChange,
  number,
  onNumberChange,
  codeLabel,
  numberPlaceholder,
  required = false,
  invalid = false,
}: PhoneFieldProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [dialDraft, setDialDraft] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const selected =
    phoneCodes.find((entry) => entry.code === countryCode) ||
    phoneCodes.find((entry) => entry.code === "TN")

  // Synchronise l'indicatif éditable quand le pays change (liste / détection).
  useEffect(() => {
    if (selected) {
      setDialDraft(selected.dial)
    }
  }, [selected?.code, selected?.dial])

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
    if (!term) return phoneCodes
    const digits = term.replace(/[^\d]/g, "")
    return phoneCodes.filter(
      (entry) =>
        entry.name.toLowerCase().includes(term) ||
        (digits.length > 0 && entry.dial.replace("+", "").startsWith(digits))
    )
  }, [query])

  const pick = (entry: PhoneCodeOption) => {
    onCountryCodeChange(entry.code)
    setDialDraft(entry.dial)
    setOpen(false)
  }

  const handleDialChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, "")
    const next = digits ? `+${digits}` : "+"
    setDialDraft(next)

    const match = findCountryByDialInput(next)
    if (match && match.code !== countryCode) {
      onCountryCodeChange(match.code)
    }
  }

  const handleDialBlur = () => {
    if (selected) {
      setDialDraft(selected.dial)
    }
  }

  const handleNumberChange = (raw: string) => {
    // Collage / saisie d'un numéro international complet (+216...)
    if (raw.includes("+") || (raw.replace(/\D/g, "").length >= 10 && raw.trim().startsWith("00"))) {
      const normalized = raw.trim().startsWith("00")
        ? `+${raw.trim().slice(2)}`
        : raw
      const { country, nationalNumber } = splitDialFromNumber(normalized)
      if (country) {
        onCountryCodeChange(country.code)
        setDialDraft(country.dial)
        onNumberChange(nationalNumber)
        return
      }
    }
    onNumberChange(sanitizePhoneNumber(raw))
  }

  return (
    <div className="mt-2 flex gap-2">
      <div ref={rootRef} className="relative flex shrink-0 gap-1.5">
        <button
          type="button"
          aria-label={codeLabel}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={`flex h-10 items-center gap-2 rounded-md border-2 bg-trading-bg-card px-2.5 text-trading-text-dark outline-none transition-colors hover:border-gold/40 focus:border-gold focus:ring-2 focus:ring-gold/20 ${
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
              className="h-5 w-7 rounded-sm object-cover"
            />
          )}
          <ChevronDown className="h-4 w-4 text-trading-text-light" />
        </button>

        <input
          type="tel"
          inputMode="tel"
          aria-label={codeLabel}
          value={dialDraft}
          onChange={(event) => handleDialChange(event.target.value)}
          onBlur={handleDialBlur}
          className={`h-10 w-[4.75rem] rounded-md border-2 bg-trading-bg-card px-2 text-center text-sm font-medium text-trading-text-dark outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 ${
            invalid ? "border-red-400" : "border-gold/20"
          }`}
          placeholder="+216"
        />

        {open && (
          <div className="absolute left-0 top-full z-50 mt-1 w-72 rounded-md border border-gold/25 bg-trading-bg-card shadow-lg">
            <div className="sticky top-0 border-b border-gold/15 bg-trading-bg-card p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-trading-text-light" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(event) =>
                    setQuery(event.target.value.replace(/[^\p{L}\p{M}\d\s+-]/gu, ""))
                  }
                  placeholder="Rechercher un pays ou un indicatif..."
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
                results.map((entry) => (
                  <button
                    key={entry.code}
                    type="button"
                    onClick={() => pick(entry)}
                    className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-gold/10 ${
                      entry.code === selected?.code ? "bg-gold/10" : ""
                    }`}
                  >
                    <Image
                      src={flagUrl(entry.code)}
                      alt=""
                      width={28}
                      height={20}
                      unoptimized
                      loading="lazy"
                      className="h-5 w-7 shrink-0 rounded-sm object-cover"
                    />
                    <span className="min-w-0 flex-1 truncate text-trading-text-dark">
                      {entry.name}
                    </span>
                    <span className="shrink-0 text-trading-text-light">{entry.dial}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <div className="relative flex-1">
        <Input
          id={id}
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required={required}
          aria-invalid={invalid}
          value={number}
          onChange={(event) => handleNumberChange(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text")
            if (pasted.includes("+") || pasted.trim().startsWith("00")) {
              event.preventDefault()
              handleNumberChange(pasted)
            }
          }}
          className={`border-2 bg-trading-bg-card text-trading-text-dark focus:border-gold focus:ring-gold/20 ${
            invalid ? "border-red-400" : "border-gold/20"
          }`}
          placeholder={numberPlaceholder}
        />
      </div>
    </div>
  )
}
