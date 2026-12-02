"use client"

import { useState } from "react"
import { DossiersFilters } from "./DossiersFilters"
import { DossiersKanban } from "./DossiersKanban"
import { ViewToggle } from "./ViewToggle"
import { DossierStatus } from "@prisma/client"

interface Dossier {
  id: string
  status: DossierStatus
  updatedAt: Date
  userId: string
  user: { email: string } | null
  vehicle: { brand: string; model: string } | null
  documents: { id: string }[]
}

interface DossiersViewProps {
  dossiers: Dossier[]
}

export function DossiersView({ dossiers }: DossiersViewProps) {
  const [view, setView] = useState<"table" | "kanban">("table")

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ViewToggle defaultView={view} onViewChange={setView} />
      </div>
      {view === "table" ? (
        <DossiersFilters dossiers={dossiers} />
      ) : (
        <DossiersKanban dossiers={dossiers} />
      )}
    </div>
  )
}

