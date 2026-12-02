import Link from "next/link"
import { Suspense } from "react"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { BusinessUnit, DossierStep, RegimeType, DossierStatus } from "@prisma/client"
import { 
  FolderOpen, 
  Eye,
  Edit,
  Trash2
} from "lucide-react"
import { SearchAndFilters } from "./_components/SearchAndFilters"
import { deleteAmenDossier } from "@/app/actions/dossier"
import { DeleteButton } from "../workflows/_components/DeleteButton"

export const dynamic = 'force-dynamic'

interface DossiersPageProps {
  searchParams: Promise<{
    step?: string
    regime?: string
    status?: string
    search?: string
    filter?: string
  }>
}

const stepColors: Record<DossierStep, string> = {
  [DossierStep.CONSEIL]: "bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary border-amen-primary/30 dark:border-amen-primary/50",
  [DossierStep.SOURCING]: "bg-amen-primary-light/10 dark:bg-amen-primary-light/20 text-amen-primary-light border-amen-primary-light/30 dark:border-amen-primary-light/50",
  [DossierStep.TRANSFERT]: "bg-amen-accent/10 dark:bg-amen-accent/20 text-amen-accent border-amen-accent/30 dark:border-amen-accent/50",
  [DossierStep.TRANSIT]: "bg-amen-accent-light/10 dark:bg-amen-accent-light/20 text-amen-accent-light border-amen-accent-light/30 dark:border-amen-accent-light/50",
  [DossierStep.HOMOLOGATION]: "bg-amen-primary-soft/10 dark:bg-amen-primary-soft/20 text-amen-primary-soft border-amen-primary-soft/30 dark:border-amen-primary-soft/50",
  [DossierStep.LIVRAISON]: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700",
}

const regimeColors: Record<RegimeType, string> = {
  [RegimeType.FCR]: "bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary border-amen-primary/30 dark:border-amen-primary/50",
  [RegimeType.ELECTRIC_HYBRID]: "bg-amen-accent/10 dark:bg-amen-accent/20 text-amen-accent border-amen-accent/30 dark:border-amen-accent/50",
  [RegimeType.FAMILLE]: "bg-amen-primary-light/10 dark:bg-amen-primary-light/20 text-amen-primary-light border-amen-primary-light/30 dark:border-amen-primary-light/50",
  [RegimeType.STANDARD]: "bg-amen-gray-dark/50 dark:bg-slate-700/50 text-amen-text-light dark:text-slate-300 border-amen-gray-dark dark:border-slate-600",
}

const statusColors: Record<DossierStatus, string> = {
  [DossierStatus.NOUVEAU]: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-700",
  [DossierStatus.EN_COURS]: "bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary border-amen-primary/30 dark:border-amen-primary/50",
  [DossierStatus.SOURCING]: "bg-amen-primary-light/10 dark:bg-amen-primary-light/20 text-amen-primary-light border-amen-primary-light/30 dark:border-amen-primary-light/50",
  [DossierStatus.ACHAT]: "bg-amen-accent/10 dark:bg-amen-accent/20 text-amen-accent border-amen-accent/30 dark:border-amen-accent/50",
  [DossierStatus.TRANSPORT]: "bg-amen-accent-light/10 dark:bg-amen-accent-light/20 text-amen-accent-light border-amen-accent-light/30 dark:border-amen-accent-light/50",
  [DossierStatus.DOUANE]: "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 border-orange-300 dark:border-orange-700",
  [DossierStatus.VALIDE]: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700",
  [DossierStatus.LIVRE]: "bg-green-200 dark:bg-green-800/50 text-green-800 dark:text-green-300 border-green-400 dark:border-green-600",
}

export default async function AmenDossiersAdminPage({ searchParams }: DossiersPageProps) {
  await requirePermission("amen:dossiers:read")
  
  const params = await searchParams
  const stepFilter = params.step as DossierStep | undefined
  const regimeFilter = params.regime as RegimeType | undefined
  const statusFilter = params.status as DossierStatus | undefined
  const searchQuery = params.search
  const filterType = params.filter

  // Build where clause
  const where: any = { businessUnit: BusinessUnit.AMEN }
  
  // Handle special filters
  if (filterType === "new") {
    where.status = DossierStatus.NOUVEAU
  } else {
    if (stepFilter) {
      where.currentStep = stepFilter
    }
    
    if (regimeFilter) {
      where.regimeType = regimeFilter
    }
    
    if (statusFilter) {
      where.status = statusFilter
    }
  }
  
  if (searchQuery) {
    where.OR = [
      { user: { email: { contains: searchQuery } } },
      { user: { name: { contains: searchQuery } } },
      { vehicle: { brand: { contains: searchQuery } } },
      { vehicle: { model: { contains: searchQuery } } },
    ]
  }

  const dossiers = await prisma.dossier.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: { 
      user: true, 
      vehicle: true,
      partner: true,
    },
    take: 200,
  })

  // Get counts for filters
  const [totalCount, stepCounts, regimeCounts, statusCounts] = await Promise.all([
    prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN } }),
    Promise.all(Object.values(DossierStep).map(step => 
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: step } })
    )),
    Promise.all(Object.values(RegimeType).map(regime => 
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, regimeType: regime } })
    )),
    Promise.all(Object.values(DossierStatus).map(status => 
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, status } })
    )),
  ])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-amen-text-dark dark:text-slate-100 mb-2 font-serif">Dossiers</h1>
          <p className="text-amen-text-light dark:text-slate-400">
            Gestion des dossiers clients - {totalCount} dossier{totalCount > 1 ? 's' : ''} au total
          </p>
        </div>
        <Link href="/admin/amen/dossiers/new">
          <Button className="bg-amen-primary hover:bg-amen-primary-dark text-white">
            <FolderOpen className="mr-2 h-4 w-4" />
            Nouveau dossier
          </Button>
        </Link>
      </div>

      {/* Search and Filters - Compact */}
      <Card className="bg-amen-bg-card dark:bg-slate-800 border-amen-gray-dark dark:border-slate-700">
        <CardContent className="pt-6">
          <Suspense fallback={<div className="h-32 animate-pulse bg-amen-bg-soft dark:bg-slate-700 rounded" />}>
            <SearchAndFilters
              searchQuery={searchQuery}
              stepFilter={stepFilter}
              regimeFilter={regimeFilter}
              statusFilter={statusFilter}
              filterType={filterType}
              stepCounts={stepCounts}
              regimeCounts={regimeCounts}
              statusCounts={statusCounts}
              stepColors={stepColors}
              regimeColors={regimeColors}
              statusColors={statusColors}
            />
          </Suspense>
        </CardContent>
      </Card>

      {/* Dossiers List */}
      <Card className="bg-amen-bg-card dark:bg-slate-800 border-amen-gray-dark dark:border-slate-700">
        <CardHeader>
          <CardTitle className="text-amen-text-dark dark:text-slate-100">Liste des dossiers</CardTitle>
        </CardHeader>
        <CardContent>
          {dossiers.length === 0 ? (
            <div className="text-center py-12">
              <FolderOpen className="h-12 w-12 text-amen-text-soft dark:text-slate-500 mx-auto mb-4" />
              <p className="text-amen-text-light dark:text-slate-400">Aucun dossier trouvé.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark dark:border-slate-700 text-left text-amen-text-light dark:text-slate-400">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule</th>
                    <th className="py-3 pr-4 font-semibold">Étape</th>
                    <th className="py-3 pr-4 font-semibold">Régime</th>
                    <th className="py-3 pr-4 font-semibold">Statut</th>
                    <th className="py-3 pr-4 font-semibold">MAJ</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dossiers.map((d) => (
                    <tr key={d.id} className="border-b border-amen-gray-dark dark:border-slate-700 hover:bg-amen-bg-soft dark:hover:bg-slate-700/50 transition-colors">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-amen-text-dark dark:text-slate-100">{d.user?.name || d.user?.email || d.userId}</div>
                        {d.user?.email && d.user?.name && (
                          <div className="text-xs text-amen-text-light dark:text-slate-400">{d.user.email}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {d.vehicle ? (
                          <div>
                            <div className="font-medium text-amen-text-dark dark:text-slate-100">{d.vehicle.brand} {d.vehicle.model}</div>
                            <div className="text-xs text-amen-text-light dark:text-slate-400">{d.vehicle.year}</div>
                          </div>
                        ) : (
                          <span className="text-amen-text-soft dark:text-slate-500">-</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {d.currentStep ? (
                          <Badge className={stepColors[d.currentStep]}>
                            {d.currentStep}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-amen-gray-dark dark:border-slate-600 text-amen-text-soft dark:text-slate-500">
                            Non défini
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {d.regimeType ? (
                          <Badge className={regimeColors[d.regimeType]}>
                            {d.regimeType === RegimeType.ELECTRIC_HYBRID ? "Électrique/Hybride" : 
                             d.regimeType === RegimeType.FAMILLE ? "Voiture FAMILLE" : d.regimeType}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-amen-gray-dark dark:border-slate-600 text-amen-text-soft dark:text-slate-500">
                            Standard
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className={statusColors[d.status]}>
                          {d.status}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-amen-text-light dark:text-slate-400">
                        {new Date(d.updatedAt).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric"
                        })}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center justify-end gap-3">
                          <Link href={`/admin/amen/dossiers/${d.id}`}>
                            <button
                              type="button"
                              className="h-8 w-8 p-0 flex items-center justify-center text-amen-primary hover:text-amen-primary-dark hover:bg-amen-primary/10 rounded transition-colors"
                              title="Voir"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </Link>
                          <Link href={`/admin/amen/dossiers/${d.id}/edit`}>
                            <button
                              type="button"
                              className="h-8 w-8 p-0 flex items-center justify-center text-amen-accent hover:text-amen-accent-dark hover:bg-amen-accent/10 rounded transition-colors"
                              title="Éditer"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                          </Link>
                          <form
                            action={async () => {
                              "use server"
                              await deleteAmenDossier(d.id)
                            }}
                            className="inline"
                          >
                            <DeleteButton
                              confirmMessage={`Êtes-vous sûr de vouloir supprimer le dossier de ${d.user?.name || d.user?.email || d.userId} ?`}
                              className="h-8 w-8 p-0 flex items-center justify-center text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors border-0"
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </DeleteButton>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
