"use client"

import { useState, useEffect } from "react"
import { Table, LayoutGrid } from "lucide-react"

type ViewMode = "table" | "kanban"

interface ViewToggleProps {
  defaultView?: ViewMode
  onViewChange?: (view: ViewMode) => void
}

export function ViewToggle({ defaultView = "table", onViewChange }: ViewToggleProps) {
  const [view, setView] = useState<ViewMode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("dossiers-view-mode") as ViewMode | null
      if (saved && (saved === "table" || saved === "kanban")) {
        return saved
      }
    }
    return defaultView
  })

  useEffect(() => {
    onViewChange?.(view)
  }, [view, onViewChange])

  const handleToggle = (newView: ViewMode) => {
    setView(newView)
    localStorage.setItem("dossiers-view-mode", newView)
  }

  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
      <button
        type="button"
        onClick={() => handleToggle("table")}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
          view === "table"
            ? "bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F]"
            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
        }`}
        aria-label="Vue tableau"
      >
        <Table className="h-4 w-4" />
        <span className="hidden sm:inline">Tableau</span>
      </button>
      <button
        type="button"
        onClick={() => handleToggle("kanban")}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
          view === "kanban"
            ? "bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F]"
            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
        }`}
        aria-label="Vue Kanban"
      >
        <LayoutGrid className="h-4 w-4" />
        <span className="hidden sm:inline">Kanban</span>
      </button>
    </div>
  )
}

