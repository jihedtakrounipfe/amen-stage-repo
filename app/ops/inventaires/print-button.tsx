"use client"

import { Printer } from "lucide-react"

export function PrintButton({ label = "Imprimer le procès-verbal" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3.5 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 print:hidden"
    >
      <Printer className="h-4 w-4" /> {label}
    </button>
  )
}
