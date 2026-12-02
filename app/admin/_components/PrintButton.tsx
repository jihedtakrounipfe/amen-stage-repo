"use client"

export function PrintButton({ label = "Imprimer" }: { label?: string }) {
  return (
    <button
      type="button"
      className="inline-flex items-center px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
      onClick={() => window.print()}
    >
      {label}
    </button>
  )
}



