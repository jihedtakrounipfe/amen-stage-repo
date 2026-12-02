"use client"

import { useState } from "react"

type Bl = { id: string; number: string; date: string; total: string }
type Group = { customerId: string; customer: string; bls: Bl[] }

/** BL à facturer, groupés par client : cocher un BL, tout un client, ou tout. Une facture est créée par client. */
export function BlPicker({ groups }: { groups: Group[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const all = groups.flatMap((group) => group.bls.map((bl) => bl.id))
  const toggle = (ids: string[], on: boolean) =>
    setPicked((current) => {
      const next = new Set(current)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  const customers = groups.filter((group) => group.bls.some((bl) => picked.has(bl.id))).length

  return (
    <div className="space-y-3">
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="blId" value={id} />
      ))}
      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        <input type="checkbox" checked={picked.size === all.length && all.length > 0} onChange={(event) => toggle(all, event.target.checked)} className="h-4 w-4 accent-violet-600" />
        Tout cocher ({all.length} BL)
      </label>
      <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
        {groups.map((group) => {
          const ids = group.bls.map((bl) => bl.id)
          const allOn = ids.every((id) => picked.has(id))
          return (
            <div key={group.customerId} className="rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <input type="checkbox" checked={allOn} onChange={(event) => toggle(ids, event.target.checked)} className="h-4 w-4 accent-violet-600" />
                {group.customer}
                <span className="font-normal text-slate-400">· {group.bls.length} BL</span>
              </label>
              <ul className="mt-1.5 space-y-1 pl-6">
                {group.bls.map((bl) => (
                  <li key={bl.id}>
                    <label className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <input type="checkbox" checked={picked.has(bl.id)} onChange={(event) => toggle([bl.id], event.target.checked)} className="h-4 w-4 accent-violet-600" />
                        <span className="font-medium text-slate-800">{bl.number}</span>
                        <span className="text-xs text-slate-400">{bl.date}</span>
                      </span>
                      <span className="tabular-nums text-slate-600">{bl.total}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
      <p className="text-xs text-slate-500">
        {picked.size ? `${picked.size} BL cochés → ${customers} facture(s), une par client (timbre fiscal compris).` : "Cochez les BL à facturer."}
      </p>
    </div>
  )
}
