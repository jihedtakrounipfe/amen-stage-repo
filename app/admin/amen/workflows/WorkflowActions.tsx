"use client"

import Link from "next/link"
import { Eye } from "lucide-react"

interface WorkflowActionsProps {
  dossierId: string
}

export function WorkflowActions({ dossierId }: WorkflowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-3">
      <Link
        href={`/admin/amen/dossiers/${dossierId}/workflow`}
        className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary transition-colors"
        title="Voir le workflow"
      >
        <Eye className="h-5 w-5" />
      </Link>
    </div>
  )
}
