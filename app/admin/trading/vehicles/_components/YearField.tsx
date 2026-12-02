"use client"

import { useEffect, useMemo, useState } from "react"
import { CreatableCombobox } from "./CreatableCombobox"

type YearFieldProps = {
  name: string
  years: number[]
  defaultValue?: string | number | null
  required?: boolean
  placeholder?: string
  allowCreate?: boolean
}

export function YearField({
  name,
  years,
  defaultValue = "",
  required = false,
  placeholder = "Rechercher une année...",
  allowCreate = false,
}: YearFieldProps) {
  const initial = defaultValue == null || defaultValue === "" ? "" : String(defaultValue)
  const [value, setValue] = useState(initial)

  const options = useMemo(() => {
    const list = years.map(String)
    if (value && !list.includes(value)) list.push(value)
    return list
  }, [years, value])

  useEffect(() => {
    const input = document.querySelector(`input[name="${name}"]`) as HTMLInputElement | null
    input?.dispatchEvent(new Event("input", { bubbles: true }))
    input?.dispatchEvent(new Event("change", { bubbles: true }))
  }, [name, value])

  return (
    <CreatableCombobox
      name={name}
      options={options}
      value={value}
      onChange={setValue}
      required={required}
      allowCreate={allowCreate}
      placeholder={placeholder}
      searchPlaceholder="Rechercher une année..."
    />
  )
}
