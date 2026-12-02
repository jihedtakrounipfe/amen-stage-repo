"use client"

export function CarsSortSelect({
  action,
  sortBy,
  options,
  hidden,
  label,
}: {
  action: string
  sortBy: string
  options: Array<{ value: string; label: string }>
  hidden: Record<string, string | string[] | undefined>
  label: string
}) {
  return (
    <form method="get" action={action} className="flex items-center gap-2">
      {Object.entries(hidden).map(([key, value]) => {
        if (key === "sortBy" || !value) return null
        if (Array.isArray(value)) {
          return value.map((entry) => (
            <input key={`${key}-${entry}`} type="hidden" name={key} value={entry} />
          ))
        }
        return <input key={key} type="hidden" name={key} value={value} />
      })}
      <label className="text-sm cars-muted">
        {label}
        <select
          name="sortBy"
          defaultValue={sortBy}
          className="cars-input ml-2 h-11 px-3 text-sm"
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </form>
  )
}
