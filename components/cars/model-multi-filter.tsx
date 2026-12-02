"use client"

import { parseAmenCarsModels } from "@/lib/amen-cars-ui"

type ModelMultiFilterProps = {
  name?: string
  options: string[]
  selected: string[]
  disabled?: boolean
  hint?: string
  emptyLabel?: string
  boxClassName?: string
}

export function CarsModelMultiFilter({
  name = "model",
  options,
  selected,
  disabled,
  hint,
  emptyLabel = "Aucun modèle disponible",
  boxClassName = "mt-1.5 max-h-44 overflow-y-auto border border-amen-gray-dark bg-amen-bg p-2 space-y-0.5",
}: ModelMultiFilterProps) {
  if (disabled) {
    return hint ? <p className="mt-1.5 text-xs cars-muted">{hint}</p> : null
  }

  if (options.length === 0) {
    return <p className="mt-1.5 text-xs cars-muted">{emptyLabel}</p>
  }

  return (
    <div className={boxClassName}>
      {options.map((model) => (
        <label
          key={model}
          className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm text-amen-text-dark hover:bg-amen-bg-card"
        >
          <input
            type="checkbox"
            name={name}
            value={model}
            defaultChecked={selected.includes(model)}
            className="h-4 w-4 accent-[#E31B23]"
          />
          <span>{model}</span>
        </label>
      ))}
    </div>
  )
}

export function parseSelectedModels(model?: string | string[]) {
  return parseAmenCarsModels(model)
}
