"use client"

import Link from "next/link"
import { DossierStatus } from "@prisma/client"
import { FileText } from "lucide-react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

interface Dossier {
  id: string
  status: DossierStatus
  updatedAt: Date
  userId: string
  user: { email: string } | null
  vehicle: { brand: string; model: string } | null
  documents: { id: string }[]
}

interface DossierCardProps {
  dossier: Dossier
}

function getStatusBadgeClass(status: DossierStatus): string {
  const baseClasses = "inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border"
  
  switch (status) {
    case DossierStatus.NOUVEAU:
      return `${baseClasses} bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800`
    case DossierStatus.EN_COURS:
      return `${baseClasses} bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800`
    case DossierStatus.SOURCING:
      return `${baseClasses} bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800`
    case DossierStatus.ACHAT:
      return `${baseClasses} bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)]`
    case DossierStatus.TRANSPORT:
      return `${baseClasses} bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800`
    case DossierStatus.DOUANE:
      return `${baseClasses} bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 border-pink-200 dark:border-pink-800`
    case DossierStatus.VALIDE:
      return `${baseClasses} bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800`
    case DossierStatus.LIVRE:
      return `${baseClasses} bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800`
    default:
      return `${baseClasses} bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600`
  }
}

export function DossierCard({ dossier }: DossierCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: dossier.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <div className="group cursor-grab active:cursor-grabbing bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 shadow-sm hover:shadow-md transition-all duration-200 hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)]">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <code className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {dossier.id.slice(0, 8)}...
            </code>
            <span className={getStatusBadgeClass(dossier.status)}>
              {dossier.status}
            </span>
          </div>
          
          <div>
            <Link 
              href={`/admin/trading/dossiers/${dossier.id}`}
              onClick={(e) => {
                // Empêcher la navigation si on est en train de dragger
                if (isDragging) {
                  e.preventDefault()
                }
              }}
              className="block"
            >
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate hover:text-[#2E3A5F] dark:hover:text-[#5A6A8F] transition-colors">
                {dossier.user?.email ?? dossier.userId}
              </p>
            </Link>
            {dossier.vehicle && (
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {dossier.vehicle.brand} {dossier.vehicle.model}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <FileText className="h-3 w-3" />
              <span>{dossier.documents.length}</span>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {new Date(dossier.updatedAt).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
              })}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

