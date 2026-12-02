"use client"

import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, Search, Inbox } from "lucide-react"

type Header = { key: string; header: string; className?: string; hideOnMobile?: boolean; isActions?: boolean; sortable?: boolean }
type Row = { id: string; text: string; cells: React.ReactNode[]; sort?: Array<string | number | null> }

function compare(a: string | number | null | undefined, b: string | number | null | undefined) {
  // Les cellules vides vont toujours en bas.
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), "fr", { numeric: true })
}

export function OpsTableView({
  title,
  description,
  headers,
  rows,
  empty,
  actions,
  searchable,
  searchPlaceholder = "Rechercher…",
}: {
  title: string
  description?: string
  headers: Header[]
  rows: Row[]
  empty: string
  actions?: React.ReactNode
  searchable: boolean
  searchPlaceholder?: string
}) {
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<{ index: number; dir: 1 | -1 } | null>(null)
  const visible = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const filtered = words.length ? rows.filter((row) => words.every((word) => row.text.includes(word))) : rows
    if (!sort) return filtered
    return [...filtered].sort((a, b) => {
      const left = a.sort?.[sort.index]
      const right = b.sort?.[sort.index]
      if (left == null || right == null) return compare(left, right)
      return compare(left, right) * sort.dir
    })
  }, [query, rows, sort])
  const toggleSort = (index: number) =>
    setSort((current) => (current?.index !== index ? { index, dir: 1 } : current.dir === 1 ? { index, dir: -1 } : null))
  const sortableHeaders = headers.map((header, index) => ({ header, index })).filter((item) => item.header.sortable)
  const actionIndex = headers.findIndex((header) => header.isActions)

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
            {title}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
              {visible.length === rows.length ? rows.length : `${visible.length} / ${rows.length}`}
            </span>
          </h2>
          {description ? <p className="mt-0.5 max-w-2xl text-sm leading-6 text-slate-500">{description}</p> : null}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {searchable ? (
            <label className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className="block min-h-10 w-full rounded-xl border-0 bg-slate-50 pl-9 pr-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-violet-500 sm:text-sm"
              />
            </label>
          ) : null}
          {sortableHeaders.length > 1 ? (
            <select
              value={sort ? `${sort.index}:${sort.dir}` : ""}
              onChange={(event) => {
                const [index, dir] = event.target.value.split(":").map(Number)
                setSort(event.target.value ? { index, dir: dir === -1 ? -1 : 1 } : null)
              }}
              aria-label="Trier"
              className="min-h-10 rounded-xl border-0 bg-slate-50 px-2 text-sm text-slate-700 ring-1 ring-inset ring-slate-200 md:hidden"
            >
              <option value="">Trier…</option>
              {sortableHeaders.flatMap(({ header, index }) => [
                <option key={`${index}:1`} value={`${index}:1`}>
                  {header.header} ↑
                </option>,
                <option key={`${index}:-1`} value={`${index}:-1`}>
                  {header.header} ↓
                </option>,
              ])}
            </select>
          ) : null}
          {actions}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Inbox className="h-5 w-5" />
          </span>
          <p className="mt-3 text-sm text-slate-500">{rows.length === 0 ? empty : "Aucun résultat pour cette recherche."}</p>
        </div>
      ) : (
        <>
          {/* Téléphone : cartes */}
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 md:hidden">
            {visible.map((row) => (
              <li key={row.id} className="px-5 py-4">
                <div className="text-sm text-slate-900">{row.cells[0]}</div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {headers.slice(1).map((header, index) =>
                    header.hideOnMobile ? null : (
                      <div key={header.key} className="min-w-0">
                        <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{header.header}</dt>
                        <dd className="mt-0.5 min-w-0 break-words text-slate-700">{row.cells[index + 1]}</dd>
                      </div>
                    ),
                  )}
                </dl>
                {actionIndex > 0 ? <div className="mt-3">{row.cells[actionIndex]}</div> : null}
              </li>
            ))}
          </ul>

          {/* Ordinateur : tableau */}
          <div className="mt-4 hidden overflow-x-auto border-t border-slate-100 md:block">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                <tr>
                  {headers.map((header, index) => (
                    <th
                      key={header.key}
                      className={`whitespace-nowrap px-5 py-3 ${header.className || ""}`}
                      aria-sort={sort?.index === index ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                    >
                      {header.sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(index)}
                          className={`inline-flex items-center gap-1 uppercase tracking-[0.06em] hover:text-slate-900 ${sort?.index === index ? "text-violet-700" : ""}`}
                        >
                          {header.header}
                          {sort?.index === index ? (
                            sort.dir === 1 ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : (
                              <ArrowDown className="h-3 w-3" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-40" />
                          )}
                        </button>
                      ) : (
                        header.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((row) => (
                  <tr key={row.id} className="align-middle transition hover:bg-violet-50/40">
                    {row.cells.map((cell, index) => (
                      <td key={headers[index]?.key ?? index} className={`px-5 py-3.5 text-slate-700 ${headers[index]?.className || ""}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
