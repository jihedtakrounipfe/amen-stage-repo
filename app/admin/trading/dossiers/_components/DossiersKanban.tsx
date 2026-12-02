"use client"

import { useState, useMemo, useEffect } from "react"
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core"
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { DossierStatus } from "@prisma/client"
import { updateTradingDossierStatus } from "@/app/actions/dossier"
import { DossierCard } from "./DossierCard"
import { KanbanColumn } from "./KanbanColumn"

interface Dossier {
  id: string
  status: DossierStatus
  updatedAt: Date
  userId: string
  user: { email: string } | null
  vehicle: { brand: string; model: string } | null
  documents: { id: string }[]
}

interface DossiersKanbanProps {
  dossiers: Dossier[]
}

const STATUS_COLUMNS: Array<{ id: DossierStatus; label: string }> = [
  { id: DossierStatus.NOUVEAU, label: "Nouveau" },
  { id: DossierStatus.EN_COURS, label: "En cours" },
  { id: DossierStatus.SOURCING, label: "Sourcing" },
  { id: DossierStatus.ACHAT, label: "Achat" },
  { id: DossierStatus.TRANSPORT, label: "Transport" },
  { id: DossierStatus.DOUANE, label: "Douane" },
  { id: DossierStatus.VALIDE, label: "Validé" },
  { id: DossierStatus.LIVRE, label: "Livré" },
]

export function DossiersKanban({ dossiers }: DossiersKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [optimisticDossiers, setOptimisticDossiers] = useState<Dossier[]>(dossiers)

  // Mettre à jour les dossiers optimistes quand les props changent
  useEffect(() => {
    setOptimisticDossiers(dossiers)
  }, [dossiers])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  // Organiser les dossiers par statut
  const dossiersByStatus = useMemo(() => {
    const grouped: Record<DossierStatus, Dossier[]> = {
      [DossierStatus.NOUVEAU]: [],
      [DossierStatus.EN_COURS]: [],
      [DossierStatus.SOURCING]: [],
      [DossierStatus.ACHAT]: [],
      [DossierStatus.TRANSPORT]: [],
      [DossierStatus.DOUANE]: [],
      [DossierStatus.VALIDE]: [],
      [DossierStatus.LIVRE]: [],
    }

    optimisticDossiers.forEach((dossier) => {
      grouped[dossier.status].push(dossier)
    })

    // Trier par date de mise à jour (plus récent en premier)
    Object.keys(grouped).forEach((status) => {
      grouped[status as DossierStatus].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
    })

    return grouped
  }, [optimisticDossiers])

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over) return

    const dossierId = active.id as string
    const newStatus = over.id as DossierStatus

    const dossier = optimisticDossiers.find((d) => d.id === dossierId)
    if (!dossier) return

    const oldStatus = dossier.status

    // Si le statut n'a pas changé, ne rien faire
    if (oldStatus === newStatus) return

    // Mise à jour optimiste
    setOptimisticDossiers((prev) =>
      prev.map((d) =>
        d.id === dossierId
          ? { ...d, status: newStatus, updatedAt: new Date() }
          : d
      )
    )

    // Mise à jour serveur
    try {
      const result = await updateTradingDossierStatus(dossierId, newStatus)
      if (!result.success) {
        // Rollback en cas d'erreur
        setOptimisticDossiers((prev) =>
          prev.map((d) =>
            d.id === dossierId ? { ...d, status: oldStatus } : d
          )
        )
        console.error("Erreur lors de la mise à jour:", result.error)
      }
    } catch (error) {
      // Rollback en cas d'erreur
      setOptimisticDossiers((prev) =>
        prev.map((d) =>
          d.id === dossierId ? { ...d, status: oldStatus } : d
        )
      )
      console.error("Erreur lors de la mise à jour:", error)
    }
  }

  const activeDossier = activeId
    ? optimisticDossiers.find((d) => d.id === activeId)
    : null

  return (
    <div className="w-full">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-purple-300 dark:scrollbar-thumb-purple-700 scrollbar-track-transparent">
          {STATUS_COLUMNS.map((column) => {
            const columnDossiers = dossiersByStatus[column.id]
            return (
              <KanbanColumn
                key={column.id}
                id={column.id}
                title={column.label}
                count={columnDossiers.length}
              >
                <SortableContext
                  items={columnDossiers.map((d) => d.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {columnDossiers.map((dossier) => (
                      <DossierCard key={dossier.id} dossier={dossier} />
                    ))}
                    {columnDossiers.length === 0 && (
                      <div className="text-center py-8 text-sm text-slate-400 dark:text-slate-500">
                        Aucun dossier
                      </div>
                    )}
                  </div>
                </SortableContext>
              </KanbanColumn>
            )
          })}
        </div>
        <DragOverlay>
          {activeDossier ? (
            <div className="opacity-90 rotate-2 scale-105 shadow-xl">
              <DossierCard dossier={activeDossier} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

