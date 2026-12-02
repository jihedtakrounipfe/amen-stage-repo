"use client"

export function FilterMultiCheckbox({
  label,
  options,
  selected,
  onChange,
  optionLabels,
}: {
  label: string
  options: string[]
  selected: string[]
  onChange: (next: string[]) => void
  optionLabels?: Record<string, string>
}) {
  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((entry) => entry !== value))
    } else {
      onChange([...selected, value])
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cars-muted)]">
          {label}
        </span>
        {selected.length > 0 ? (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[10px] font-semibold uppercase tracking-wide text-[#E31B23]"
          >
            Effacer
          </button>
        ) : null}
      </div>
      {options.length === 0 ? (
        <p className="text-xs text-[var(--cars-muted)]">—</p>
      ) : (
        <div className="max-h-44 overflow-y-auto border border-[var(--cars-line)] bg-white p-2 dark:bg-[#111]">
          {options.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-[var(--cars-paper)]"
            >
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={() => toggle(option)}
                className="h-4 w-4 accent-[#E31B23]"
              />
              <span>{optionLabels?.[option] ?? option}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
