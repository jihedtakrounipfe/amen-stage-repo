"use client"

export function ShopSortSelect({
  action,
  sort,
  options,
  hidden,
  label,
}: {
  action: string
  sort: string
  options: Array<{ value: string; label: string }>
  hidden: Record<string, string | string[] | undefined>
  label: string
}) {
  return (
    <form method="get" action={action} className="shop-results-sort">
      {Object.entries(hidden).map(([key, value]) => {
        if (key === "tri" || !value) return null
        if (Array.isArray(value)) {
          return value.map((entry) => (
            <input key={`${key}-${entry}`} type="hidden" name={key} value={entry} />
          ))
        }
        return <input key={key} type="hidden" name={key} value={value} />
      })}
      <label className="shop-results-sort__label">
        <span className="shop-results-sort__text">{label}</span>
        <select
          name="tri"
          defaultValue={sort || "featured"}
          className="shop-field shop-filter-select shop-results-sort__select"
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
