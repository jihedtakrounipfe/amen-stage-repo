"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, Pencil, UserRound, X } from "lucide-react"
import { customerType } from "@/lib/ops/customer-types"
import { CUSTOMER_TYPE_ICONS } from "./customer-type"
import { CustomerPicker, type PickerCustomer, type PickerPlace, type PickerZone } from "./customer-picker"
import { NewCustomerSheet } from "./customer-new"
import { tnd, type Position } from "./field-utils"
import type { CustomerHealth } from "@/lib/ops/customer-health"

/**
 * Champ « Client » d'une vente : affiche le client choisi et ouvre le chercheur
 * (lieu, type, nom, surnom, matricule, CIN…) avec la possibilité d'ajouter un client sur place.
 */
export function CustomerField({
  customers,
  zones = [],
  openByCustomer,
  value,
  onChange,
  onCreated,
  onUpdated,
  canEdit = false,
  emptyLabel = "Comptoir / passant",
  position = null,
  healthOf,
}: {
  customers: PickerCustomer[]
  zones?: PickerZone[]
  openByCustomer?: Map<string, number>
  value: string
  onChange: (id: string) => void
  onCreated?: (customer: PickerCustomer) => void
  /** Fiche corrigée depuis le terrain (droit « Modifier les fiches clients »). */
  onUpdated?: (customer: PickerCustomer) => void
  canEdit?: boolean
  emptyLabel?: string
  position?: Position | null
  healthOf?: (customer: PickerCustomer) => CustomerHealth | null
}) {
  const [editing, setEditing] = useState<PickerCustomer | null>(null)
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState<Partial<PickerPlace & { name: string }> | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = ""
    }
  }, [open])

  const selected = customers.find((customer) => customer.id === value)
  const info = selected ? customerType(selected.category) : null
  const Icon = info ? CUSTOMER_TYPE_ICONS[info.icon] : UserRound
  const owed = selected ? openByCustomer?.get(selected.id) ?? 0 : 0

  return (
    <>
      <div className="mt-1.5 flex items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-inset ring-slate-200">
        <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left hover:bg-slate-50">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selected ? "text-white" : "bg-slate-100 text-slate-400"}`}
            style={selected && info ? { background: info.color } : undefined}
          >
            <Icon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-slate-900">{selected ? selected.name : emptyLabel}</span>
            <span className="block truncate text-xs text-slate-500">
              {selected
                ? [info?.label, selected.delegation || selected.city, owed > 0 ? `doit ${tnd(owed)}` : null].filter(Boolean).join(" · ")
                : "Touchez pour choisir ou ajouter un client"}
            </span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
        </button>
        {selected && canEdit && !selected.local ? (
          <button type="button" onClick={() => setEditing(selected)} className="flex h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-violet-700 hover:bg-violet-50" aria-label="Modifier la fiche du client">
            <Pencil className="h-4 w-4" />
            <span className="hidden sm:inline">Modifier</span>
          </button>
        ) : null}
        {selected ? (
          <button type="button" onClick={() => onChange("")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Retirer le client">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {open && mounted
        ? createPortal(
            <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={() => setOpen(false)}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Choisir un client"
                onClick={(event) => event.stopPropagation()}
                className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-slate-50 shadow-2xl sm:rounded-3xl"
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
                  <h2 className="text-lg font-bold text-slate-900">Choisir le client</h2>
                  <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4">
                  <CustomerPicker
                    customers={customers}
                    zones={zones}
                    openByCustomer={openByCustomer}
                    selectedId={value}
                    stickyAdd
                    autoFocus
                    position={position}
                    healthOf={healthOf}
                    onSelect={(customer) => {
                      onChange(customer.id)
                      setOpen(false)
                    }}
                    onAdd={(prefill) => {
                      setOpen(false)
                      setAdding(prefill)
                    }}
                  />
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {editing ? (
        <NewCustomerSheet
          zones={zones}
          knownDelegations={customers.map((customer) => customer.delegation)}
          editing={editing}
          onClose={() => setEditing(null)}
          onCreated={(customer) => {
            setEditing(null)
            onUpdated?.(customer)
          }}
        />
      ) : null}
      {adding ? (
        <NewCustomerSheet
          zones={zones}
          knownDelegations={customers.map((customer) => customer.delegation)}
          prefill={adding}
          onClose={() => setAdding(null)}
          onCreated={(customer) => {
            setAdding(null)
            onCreated?.(customer)
            onChange(customer.id)
          }}
        />
      ) : null}
    </>
  )
}
