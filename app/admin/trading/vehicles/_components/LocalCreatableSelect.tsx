"use client"

import { useEffect, useState } from "react"
import { CreatableCombobox } from "./CreatableCombobox"

type LocalCreatableSelectProps = {
  options: string[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  allowCreate?: boolean
  className?: string
}

/** Combobox recherchable ; l’ajout enrichit seulement les options locales (pas de BDD). */
export function LocalCreatableSelect({
  options: initialOptions,
  value,
  onChange,
  placeholder = "Rechercher ou sélectionner...",
  searchPlaceholder = "Taper pour rechercher...",
  allowCreate = true,
  className,
}: LocalCreatableSelectProps) {
  const [options, setOptions] = useState(initialOptions)

  useEffect(() => {
    setOptions((prev) => {
      const merged = new Set([...initialOptions, ...prev, value].filter(Boolean))
      return [...merged].sort((a, b) => a.localeCompare(b, "fr"))
    })
  }, [initialOptions, value])

  return (
    <CreatableCombobox
      options={options}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      searchPlaceholder={searchPlaceholder}
      allowCreate={allowCreate}
      onCreate={(next) => {
        setOptions((prev) =>
          prev.some((o) => o.toLowerCase() === next.toLowerCase())
            ? prev
            : [...prev, next].sort((a, b) => a.localeCompare(b, "fr"))
        )
        return next
      }}
      className={className}
    />
  )
}
