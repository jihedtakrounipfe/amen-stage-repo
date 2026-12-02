"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { ChevronDown, Search } from "lucide-react"
import {
  phoneCodes,
  splitDialFromNumber,
  type PhoneCodeOption,
} from "@/lib/phone-codes"
import { sanitizePhoneNumber } from "@/components/trading/phone-field"

function flagUrl(code: string) {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`
}

type TritonisShopPhoneFieldProps = {
  countryCode: string
  onCountryCodeChange: (value: string) => void
  number: string
  onNumberChange: (value: string) => void
  placeholder?: string
}

/** Champ téléphone Tritonis Shop : une seule rangée (drapeau + indicatif + numéro). */
export function TritonisShopPhoneField({
  countryCode,
  onCountryCodeChange,
  number,
  onNumberChange,
  placeholder = "438 000 0000",
}: TritonisShopPhoneFieldProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const selected =
    phoneCodes.find((entry) => entry.code === countryCode) ||
    phoneCodes.find((entry) => entry.code === "CA")

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  useEffect(() => {
    if (open) searchRef.current?.focus()
    else setQuery("")
  }, [open])

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return phoneCodes
    const digits = term.replace(/[^\d]/g, "")
    return phoneCodes.filter(
      (entry) =>
        entry.name.toLowerCase().includes(term) ||
        (digits.length > 0 && entry.dial.replace("+", "").startsWith(digits)),
    )
  }, [query])

  const pick = (entry: PhoneCodeOption) => {
    onCountryCodeChange(entry.code)
    setOpen(false)
  }

  const handleNumberChange = (raw: string) => {
    if (raw.includes("+") || (raw.replace(/\D/g, "").length >= 10 && raw.trim().startsWith("00"))) {
      const normalized = raw.trim().startsWith("00") ? `+${raw.trim().slice(2)}` : raw
      const { country, nationalNumber } = splitDialFromNumber(normalized)
      if (country) {
        onCountryCodeChange(country.code)
        onNumberChange(nationalNumber)
        return
      }
    }
    onNumberChange(sanitizePhoneNumber(raw))
  }

  return (
    <div ref={rootRef} className="ts-phone">
      <div className={`ts-phone__shell${open ? " is-open" : ""}`}>
        <button
          type="button"
          className="ts-phone__country"
          aria-label="Indicatif pays"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {selected ? (
            <Image
              src={flagUrl(selected.code)}
              alt=""
              width={22}
              height={16}
              unoptimized
              className="ts-phone__flag"
            />
          ) : null}
          <span className="ts-phone__dial">{selected?.dial || "+1"}</span>
          <ChevronDown className={`ts-phone__chevron${open ? " is-open" : ""}`} />
        </button>

        <span className="ts-phone__divider" aria-hidden />

        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          className="ts-phone__number"
          value={number}
          placeholder={placeholder}
          onChange={(event) => handleNumberChange(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text")
            if (pasted.includes("+") || pasted.trim().startsWith("00")) {
              event.preventDefault()
              handleNumberChange(pasted)
            }
          }}
        />
      </div>

      {open ? (
        <div className="ts-phone__menu" role="listbox">
          <div className="ts-phone__search">
            <Search className="ts-phone__search-icon" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value.replace(/[^\p{L}\p{M}\d\s+-]/gu, ""))
              }
              placeholder="Pays ou indicatif…"
              aria-label="Rechercher un pays"
            />
          </div>
          <div className="ts-phone__list">
            {results.length === 0 ? (
              <p className="ts-phone__empty">Aucun pays trouvé</p>
            ) : (
              results.map((entry) => (
                <button
                  key={entry.code}
                  type="button"
                  role="option"
                  aria-selected={entry.code === selected?.code}
                  className={`ts-phone__option${entry.code === selected?.code ? " is-on" : ""}`}
                  onClick={() => pick(entry)}
                >
                  <Image
                    src={flagUrl(entry.code)}
                    alt=""
                    width={22}
                    height={16}
                    unoptimized
                    loading="lazy"
                    className="ts-phone__flag"
                  />
                  <span className="ts-phone__option-name">{entry.name}</span>
                  <span className="ts-phone__option-dial">{entry.dial}</span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
