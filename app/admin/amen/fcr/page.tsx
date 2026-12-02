import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit, RegimeType, DossierStep } from "@prisma/client"
import { TrendingUp, Calculator, FileCheck, AlertCircle, CheckCircle2 } from "lucide-react"
import Link from "next/link"

export default async function FCRPage() {
  await requirePermission("amen:fcr:read")

  const fcrDossiers = await prisma.dossier.findMany({
    where: { 
      businessUnit: BusinessUnit.AMEN,
      regimeType: RegimeType.FCR
    },
    include: {
      user: true,
      vehicle: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })

  // Calculate total potential savings
  let totalSavings = 0
  fcrDossiers.forEach(dossier => {
    if (dossier.fcrData) {
      try {
        const fcrData = typeof dossier.fcrData === 'string' ? JSON.parse(dossier.fcrData) : dossier.fcrData
        if (fcrData.economies) {
          totalSavings += Number(fcrData.economies) || 0
        }
      } catch {
        // Ignore parse errors
      }
    }
  })

  const eligibleCount = fcrDossiers.filter(d => {
    if (!d.fcrData) return false
    try {
      const fcrData = typeof d.fcrData === 'string' ? JSON.parse(d.fcrData) : d.fcrData
      return fcrData.eligible === true
    } catch {
      return false
    }
  }).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Optimisation FCR</h1>
        <p className="text-amen-text-light">
          Diagnostic d&apos;éligibilité et montage de dossiers pour minimiser les taxes
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Dossiers FCR</CardTitle>
            <TrendingUp className="h-4 w-4 text-amen-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-text-dark">{fcrDossiers.length}</div>
            <p className="text-xs text-amen-text-light mt-1">Total des dossiers FCR</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Éligibles</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{eligibleCount}</div>
            <p className="text-xs text-amen-text-light mt-1">Dossiers éligibles</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Économies totales</CardTitle>
            <Calculator className="h-4 w-4 text-amen-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-accent">{totalSavings.toLocaleString()} TND</div>
            <p className="text-xs text-amen-text-light mt-1">Économies potentielles</p>
          </CardContent>
        </Card>
      </div>

      {/* Dossiers List */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Dossiers FCR</CardTitle>
        </CardHeader>
        <CardContent>
          {fcrDossiers.length === 0 ? (
            <div className="text-center py-12">
              <TrendingUp className="h-12 w-12 text-amen-text-soft mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun dossier FCR.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark text-left text-amen-text-light">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule</th>
                    <th className="py-3 pr-4 font-semibold">Éligibilité</th>
                    <th className="py-3 pr-4 font-semibold">Économies</th>
                    <th className="py-3 pr-4 font-semibold">Étape</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {fcrDossiers.map((dossier) => {
                    let fcrData: any = null
                    let isEligible = false
                    let economies = 0

                    if (dossier.fcrData) {
                      try {
                        fcrData = typeof dossier.fcrData === 'string' ? JSON.parse(dossier.fcrData) : dossier.fcrData
                        isEligible = fcrData.eligible === true
                        economies = Number(fcrData.economies) || 0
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
                          {fcrData ? (
                            isEligible ? (
                              <Badge className="bg-green-100 text-green-700">
                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                Éligible
                              </Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-700">
                                <AlertCircle className="mr-1 h-3 w-3" />
                                Non éligible
                              </Badge>
                            )
                          ) : (
                            <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                              À évaluer
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {economies > 0 ? (
                            <div className="font-semibold text-amen-accent">
                              {economies.toLocaleString()} TND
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

