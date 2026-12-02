"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { ChevronDown, X } from "lucide-react"
import { GOVERNORATES, TUNISIA, delegationsOf, fold } from "@/lib/ops/tunisia"
import { Field, fieldClass } from "./form"

/**
 * Liste déroulante avec recherche : on tape quelques lettres (sans accents ni majuscules), la liste se filtre.
 * Le champ nommé est le texte lui-même : il part avec le formulaire et peut être rempli par la lecture d'une pièce.
 * strict : à la sortie du champ, la saisie est ramenée à une valeur de la liste (ou vidée).
 */
export function TypeAhead({
  name,
  options,
  defaultValue = "",
  value,
  onChange,
  placeholder = "Rechercher…",
  strict = true,
  required,
  className = fieldClass,
}: {
  name?: string
  options: string[]
  defaultValue?: string
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  strict?: boolean
  required?: boolean
  className?: string
}) {
  const [inner, setInner] = useState(defaultValue)
  const text = value ?? inner
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [typed, setTyped] = useState(false)
  const listId = useId()
  const wrap = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const set = (next: string) => {
    if (value === undefined) setInner(next)
    onChange?.(next)
  }

  // Tant qu'on n'a pas tapé, la liste entière est proposée (la valeur choisie reste en tête de liste visible).
  const shown = useMemo(() => {
    const query = typed ? fold(text) : ""
    if (!query) return options
    const starts = options.filter((option) => fold(option).startsWith(query))
    const contains = options.filter((option) => !fold(option).startsWith(query) && fold(option).includes(query))
    return [...starts, ...contains]
  }, [options, text, typed])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | TouchEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    document.addEventListener("touchstart", close)
    return () => {
      document.removeEventListener("mousedown", close)
      document.removeEventListener("touchstart", close)
    }
  }, [open])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active])

  const choose = (option: string) => {
    set(option)
    setTyped(false)
    setOpen(false)
  }

  const settle = () => {
    setTyped(false)
    if (!strict || !text.trim()) return
    const exact = options.find((option) => fold(option) === fold(text))
    if (exact) {
      if (exact !== text) set(exact)
      return
    }
    set(shown.length === 1 ? shown[0] : "")
  }

  return (
    <div ref={wrap} className="relative">
      <input
        name={name}
        value={text}
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        placeholder={placeholder}
        className={`${className} pr-16`}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          set(event.target.value)
          setTyped(true)
          setActive(0)
          setOpen(true)
        }}
        onBlur={() => window.setTimeout(settle, 120)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault()
            setOpen(true)
            setActive((index) => Math.min(index + 1, shown.length - 1))
          } else if (event.key === "ArrowUp") {
            event.preventDefault()
            setActive((index) => Math.max(index - 1, 0))
          } else if (event.key === "Enter" && open && shown[active]) {
            event.preventDefault()
            choose(shown[active])
          } else if (event.key === "Escape") {
            setOpen(false)
          }
        }}
      />
      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-1 pr-2">
        {text ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Effacer"
            className="pointer-events-auto rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              set("")
              setTyped(false)
              setOpen(true)
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </span>
      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-[90] mt-1 max-h-60 w-full overflow-y-auto rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-slate-200"
        >
          {shown.length ? (
            shown.map((option, index) => (
              <li
                key={option}
                data-index={index}
                role="option"
                aria-selected={option === text}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                onMouseEnter={() => setActive(index)}
                className={`cursor-pointer px-3 py-2 ${index === active ? "bg-violet-50 text-violet-800" : "text-slate-700"} ${option === text ? "font-semibold" : ""}`}
              >
                {option}
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-slate-400">{strict ? "Aucun résultat" : "Valeur libre : elle sera gardée telle quelle"}</li>
          )}
        </ul>
      ) : null}
    </div>
  )
}

/** Gouvernorat puis délégation (liste du gouvernorat choisi, saisie libre permise), pour les formulaires non pilotés. */
export function PlaceFields({
  governorate = "",
  delegation = "",
  required = false,
  extraDelegations = [],
}: {
  governorate?: string | null
  delegation?: string | null
  required?: boolean
  extraDelegations?: Array<string | null | undefined>
}) {
  const [gov, setGov] = useState(governorate || "")
  const [del, setDel] = useState(delegation || "")
  const delegations = useMemo(
    () => (gov ? delegationsOf(gov, extraDelegations) : delegationsOf(null, [...Object.values(TUNISIA).flat(), ...extraDelegations])),
    [gov, extraDelegations],
  )
  return (
    <>
      <Field label="Gouvernorat">
        <TypeAhead name="governorate" options={GOVERNORATES} value={gov} onChange={setGov} required={required} placeholder="Tapez : sfax, tozeur…" />
      </Field>
      <Field label="Délégation">
        <TypeAhead name="delegation" options={delegations} value={del} onChange={setDel} strict={false} placeholder={gov ? `Délégations de ${gov}` : "Choisir d’abord le gouvernorat"} />
      </Field>
    </>
  )
}
