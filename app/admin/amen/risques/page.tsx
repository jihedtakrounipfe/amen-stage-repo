import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit, RiskLevel, DossierStep } from "@prisma/client"
import { Shield, AlertTriangle, CheckCircle2, FileCheck } from "lucide-react"
import Link from "next/link"

export default async function RisquesPage() {
  await requirePermission("amen:risques:read")

  const dossiersRisque = await prisma.dossier.findMany({
    where: { 
      businessUnit: BusinessUnit.AMEN,
      riskLevel: { in: [RiskLevel.MEDIUM, RiskLevel.HIGH] }
    },
    include: {
      user: true,
      vehicle: true,
    },
    orderBy: [
      { riskLevel: "desc" },
      { updatedAt: "desc" }
    ],
    take: 100,
  })

  const [highRisk, mediumRisk, total, withHomologation] = await Promise.all([
    prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, riskLevel: RiskLevel.HIGH } }),
    prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, riskLevel: RiskLevel.MEDIUM } }),
    prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN } }),
    prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.HOMOLOGATION } }),
  ])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Gestion des Risques</h1>
        <p className="text-amen-text-light">
          Audit de conformité avant achat et suivi de l&apos;homologation ATI
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Risque élevé</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{highRisk}</div>
            <p className="text-xs text-amen-text-light mt-1">Nécessitent attention</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Risque moyen</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{mediumRisk}</div>
            <p className="text-xs text-amen-text-light mt-1">Surveillance requise</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">En homologation</CardTitle>
            <FileCheck className="h-4 w-4 text-amen-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-primary">{withHomologation}</div>
            <p className="text-xs text-amen-text-light mt-1">Dossiers ATI</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Total dossiers</CardTitle>
            <Shield className="h-4 w-4 text-amen-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-text-dark">{total}</div>
            <p className="text-xs text-amen-text-light mt-1">Tous les dossiers</p>
          </CardContent>
        </Card>
      </div>

      {/* Dossiers à Risque */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Dossiers à Risque</CardTitle>
        </CardHeader>
        <CardContent>
          {dossiersRisque.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun dossier à risque identifié.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark text-left text-amen-text-light">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule</th>
                    <th className="py-3 pr-4 font-semibold">Niveau de risque</th>
                    <th className="py-3 pr-4 font-semibold">Étape</th>
                    <th className="py-3 pr-4 font-semibold">Conformité</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dossiersRisque.map((dossier) => {
                    let homologation: any = null
                    if (dossier.homologationData) {
                      try {
                        homologation = typeof dossier.homologationData === 'string' ? JSON.parse(dossier.homologationData) : dossier.homologationData
                      } catch {
                        // Ignore parse errors
                      }
                    }

                    return (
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
                          {dossier.riskLevel === RiskLevel.HIGH ? (
                            <Badge className="bg-red-100 text-red-700 border-red-300">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              Élevé
                            </Badge>
                          ) : (
                            <Badge className="bg-orange-100 text-orange-700 border-orange-300">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              Moyen
                            </Badge>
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
                          {homologation?.conforme !== undefined ? (
                            homologation.conforme ? (
                              <Badge className="bg-green-100 text-green-700">
                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                Conforme
                              </Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-700">
                                <AlertTriangle className="mr-1 h-3 w-3" />
                                Non conforme
                              </Badge>
                            )
                          ) : (
                            <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                              À vérifier
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <Link href={`/admin/amen/dossiers/${dossier.id}`}>
                            <Button size="sm" variant="outline" className="border-amen-primary text-amen-primary hover:bg-amen-primary/10">
                              Voir
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

