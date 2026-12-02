import { isValidElement } from "react"
import { OpsTableView } from "./table-view"

export type OpsColumn<T> = {
  key: string
  header: string
  className?: string
  cell: (row: T) => React.ReactNode
  /** Masque la colonne dans la vue cartes mobile. */
  hideOnMobile?: boolean
  /** Valeur de tri. Par défaut : déduite du texte affiché (montants, dates, noms). */
  sort?: (row: T) => string | number | null
  /** false : colonne non triable. */
  sortable?: boolean
}

/** Texte visible d'une cellule (parcourt les éléments React rendus côté serveur). */
function nodeText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join(" ")
  if (isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode }
    return nodeText(props.children)
  }
  return ""
}

/** Clé de tri : nombre si la cellule commence par un montant ou une date, sinon texte. */
export function sortKey(text: string): string | number | null {
  const clean = text.replace(/\s+/g, " ").trim()
  if (!clean || clean === "—") return null
  const date = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (date) return Number(`${date[3]}${date[2].padStart(2, "0")}${date[1].padStart(2, "0")}`)
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return Number(`${iso[1]}${iso[2]}${iso[3]}`)
  const amount = clean.replace(/[\u00a0\u202f ]/g, "").match(/^[-−+]?\d[\d.,]*/)
  if (amount) {
    let raw = amount[0].replace("−", "-")
    // « 1 234,500 » ou « 1.234,5 » → 1234.5 ; « 12.5 » → 12.5
    if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".")
    const value = Number(raw)
    if (Number.isFinite(value)) return value
  }
  return clean.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}

function searchText(row: unknown): string {
  if (row == null) return ""
  if (typeof row === "string" || typeof row === "number") return String(row)
  if (typeof row !== "object") return ""
  const parts: string[] = []
  for (const value of Object.values(row as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number") parts.push(String(value))
    else if (value && typeof value === "object" && !(value instanceof Date) && !Array.isArray(value)) {
      for (const inner of Object.values(value as Record<string, unknown>)) {
        if (typeof inner === "string") parts.push(inner)
      }
    }
  }
  return parts.join(" ")
}

/**
 * Tableau de données : recherche instantanée, en-tête collant,
 * et cartes empilées sur téléphone au lieu d'un tableau qui déborde.
 */
export function OpsDataTable<T extends { id: string }>({
  title,
  description,
  columns,
  rows,
  empty,
  actions,
  searchable = true,
  search,
  searchPlaceholder,
}: {
  title: string
  description?: string
  columns: OpsColumn<T>[]
  rows: T[]
  empty: string
  /** Boutons d'en-tête (ex. un panneau « Nouveau »). */
  actions?: React.ReactNode
  searchable?: boolean
  search?: (row: T) => string
  searchPlaceholder?: string
  /** Conservés pour compatibilité. */
  createHref?: string
  createLabel?: string
  canCreate?: boolean
}) {
  return (
    <OpsTableView
      title={title}
      description={description}
      empty={empty}
      actions={actions}
      searchable={searchable && rows.length > 5}
      searchPlaceholder={searchPlaceholder}
      headers={columns.map((column) => ({
        key: column.key,
        header: column.header,
        className: column.className,
        hideOnMobile: column.hideOnMobile || column.key === "actions",
        isActions: column.key === "actions",
        sortable: column.key !== "actions" && column.sortable !== false && Boolean(column.header),
      }))}
      rows={rows.map((row) => {
        const cells = columns.map((column) => column.cell(row))
        return {
          id: row.id,
          text: (search ? search(row) : searchText(row)).toLowerCase(),
          cells,
          sort: columns.map((column, index) => (column.sort ? column.sort(row) : sortKey(nodeText(cells[index])))),
        }
      })}
    />
  )
}
