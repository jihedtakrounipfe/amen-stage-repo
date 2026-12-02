import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit, DossierStep } from "@prisma/client"
import { FileText, Calendar, CheckCircle2, Clock, AlertCircle } from "lucide-react"
import Link from "next/link"

export default async function AdministratifPage() {
  await requirePermission("amen:administratif:read")

  const dossiers = await prisma.dossier.findMany({
    where: { 
      businessUnit: BusinessUnit.AMEN,
      currentStep: { in: [DossierStep.TRANSIT, DossierStep.HOMOLOGATION, DossierStep.LIVRAISON] }
    },
    include: {
      user: true,
      vehicle: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })

  const [enDouane, enAttente, completes] = await Promise.all([
    prisma.dossier.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        statusDouane: { not: null }
      } 
    }),
    prisma.dossier.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        currentStep: DossierStep.TRANSIT
      } 
    }),
    prisma.dossier.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        currentStep: DossierStep.LIVRAISON
      } 
    }),
  ])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Ingénierie Administrative</h1>
        <p className="text-amen-text-light">
          Interface avec la douane tunisienne et suivi des formalités administratives
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">En douane</CardTitle>
            <FileText className="h-4 w-4 text-amen-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-primary">{enDouane}</div>
            <p className="text-xs text-amen-text-light mt-1">Dossiers douaniers</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">En transit</CardTitle>
            <Clock className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{enAttente}</div>
            <p className="text-xs text-amen-text-light mt-1">En attente</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Livrés</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{completes}</div>
            <p className="text-xs text-amen-text-light mt-1">Dossiers complétés</p>
          </CardContent>
        </Card>
      </div>

      {/* Dossiers List */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Dossiers Administratifs</CardTitle>
        </CardHeader>
        <CardContent>
          {dossiers.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-amen-text-soft mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun dossier en cours.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark text-left text-amen-text-light">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule</th>
                    <th className="py-3 pr-4 font-semibold">Étape</th>
                    <th className="py-3 pr-4 font-semibold">Statut douane</th>
                    <th className="py-3 pr-4 font-semibold">Dernière MAJ</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dossiers.map((dossier) => (
                    <tr key={dossier.id} className="border-b border-amen-gray-dark hover:bg-amen-bg-soft transition-colors">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-amen-text-dark">{dossier.user?.name || dossier.user?.email || dossier.userId}</div>
                      </td>
                      <td className="py-3 pr-4">
                        {dossier.vehicle ? (
                          <div>
                            <div className="font-medium text-amen-text-dark">{dossier.vehicle.brand} {dossier.vehicle.model}</div>
                            <div className="text-xs text-amen-text-light">{dossier.vehicle.year}</div>
                          </div>
                        ) : (
                          <span className="text-amen-text-soft">-</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {dossier.currentStep ? (
                          <Badge className="bg-amen-primary/10 text-amen-primary">
                            {dossier.currentStep}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                            Non définie
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {dossier.statusDouane ? (
                          <Badge className="bg-amen-accent/10 text-amen-accent">
                            {dossier.statusDouane}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                            Non défini
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-amen-text-light">
                        {new Date(dossier.updatedAt).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "short"
                        })}
                      </td>
                      <td className="py-3 text-right">
                        <Link href={`/admin/amen/dossiers/${dossier.id}`}>
                          <Button size="sm" variant="outline" className="border-amen-primary text-amen-primary hover:bg-amen-primary/10">
                            Voir
                          </Button>
                        </Link>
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

