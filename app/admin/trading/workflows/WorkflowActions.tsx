"use client"

import Link from "next/link"
import { Eye } from "lucide-react"

interface WorkflowActionsProps {
  saleId: string
}

export function WorkflowActions({ saleId }: WorkflowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-3">
      <Link
        href={`/admin/trading/ventes/${saleId}/workflow`}
        className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] transition-colors"
        title="Voir"
      >
        <Eye className="h-5 w-5" />
      </Link>
    </div>
  )
}
