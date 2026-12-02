"use client"

import { useDroppable } from "@dnd-kit/core"
import { DossierStatus } from "@prisma/client"
import { cn } from "@/lib/utils"

interface KanbanColumnProps {
  id: DossierStatus
  title: string
  count: number
  children: React.ReactNode
}

function getColumnColor(status: DossierStatus): string {
  switch (status) {
    case DossierStatus.NOUVEAU:
      return "border-blue-200 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-900/10"
    case DossierStatus.EN_COURS:
      return "border-yellow-200 dark:border-yellow-800 bg-yellow-50/30 dark:bg-yellow-900/10"
    case DossierStatus.SOURCING:
      return "border-orange-200 dark:border-orange-800 bg-orange-50/30 dark:bg-orange-900/10"
    case DossierStatus.ACHAT:
      return "border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] bg-[rgba(46,58,95,0.08)] dark:bg-[rgba(62,78,111,0.1)]"
    case DossierStatus.TRANSPORT:
      return "border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-900/10"
    case DossierStatus.DOUANE:
      return "border-pink-200 dark:border-pink-800 bg-pink-50/30 dark:bg-pink-900/10"
    case DossierStatus.VALIDE:
      return "border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10"
    case DossierStatus.LIVRE:
      return "border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-900/10"
    default:
      return "border-slate-200 dark:border-slate-700 bg-slate-50/30 dark:bg-slate-800/30"
  }
}

export function KanbanColumn({ id, title, count, children }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id,
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex-shrink-0 w-72 rounded-lg border-2 p-4 transition-all",
        getColumnColor(id),
        isOver && "ring-2 ring-purple-500 dark:ring-purple-400 ring-offset-2"
      )}
    >
      <div className="mb-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full">
            {count}
          </span>
        </div>
      </div>
      <div className="min-h-[200px] max-h-[calc(100vh-300px)] overflow-y-auto">
        {children}
      </div>
    </div>
  )
}


