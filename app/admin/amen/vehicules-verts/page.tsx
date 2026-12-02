import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit, RegimeType } from "@prisma/client"
import { Zap, DollarSign, CheckCircle2, Battery } from "lucide-react"
import Link from "next/link"

export default async function VehiculesVertsPage() {
  await requirePermission("amen:vehicules-verts:read")

  const dossiers = await prisma.dossier.findMany({
    where: { 
      businessUnit: BusinessUnit.AMEN,
      regimeType: RegimeType.ELECTRIC_HYBRID
    },
    include: {
      user: true,
      vehicle: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })

  // Calculate total exoneration savings
  let totalExoneration = 0
  let electricCount = 0
  let hybridCount = 0

  dossiers.forEach(dossier => {
    if (dossier.vehicle) {
      const fuelType = dossier.vehicle.fuelType?.toLowerCase() || ""
      if (fuelType.includes("electric") || fuelType.includes("électrique")) {
        electricCount++
      } else if (fuelType.includes("hybrid") || fuelType.includes("hybride")) {
        hybridCount++
      }
    }
    
    // Estimate exoneration (simplified calculation)
    if (dossier.vehicle?.price) {
      // Electric: 100% exoneration, Hybrid: 50-80% exoneration
      const isElectric = dossier.vehicle.fuelType?.toLowerCase().includes("electric") || 
                        dossier.vehicle.fuelType?.toLowerCase().includes("électrique")
      const exonerationRate = isElectric ? 1.0 : 0.65
      const estimatedTax = dossier.vehicle.price * 0.3 // Assume 30% base tax
      totalExoneration += estimatedTax * exonerationRate
    }
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Véhicules Électriques & Hybrides</h1>
        <p className="text-amen-text-light">
          Suivi des exonérations douanières et avantages fiscaux
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Total dossiers</CardTitle>
            <Zap className="h-4 w-4 text-amen-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-text-dark">{dossiers.length}</div>
            <p className="text-xs text-amen-text-light mt-1">Véhicules verts</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">100% Électriques</CardTitle>
            <Battery className="h-4 w-4 text-amen-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-primary">{electricCount}</div>
            <p className="text-xs text-amen-text-light mt-1">Exonération totale</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Hybrides</CardTitle>
            <Zap className="h-4 w-4 text-amen-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-accent">{hybridCount}</div>
            <p className="text-xs text-amen-text-light mt-1">Exonération partielle</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Économies totales</CardTitle>
            <DollarSign className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {totalExoneration.toLocaleString()} TND
            </div>
            <p className="text-xs text-amen-text-light mt-1">Exonérations estimées</p>
          </CardContent>
        </Card>
      </div>

      {/* Dossiers List */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Dossiers Véhicules Verts</CardTitle>
        </CardHeader>
        <CardContent>
          {dossiers.length === 0 ? (
            <div className="text-center py-12">
              <Zap className="h-12 w-12 text-amen-text-soft mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun dossier véhicule électrique/hybride.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark text-left text-amen-text-light">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule</th>
                    <th className="py-3 pr-4 font-semibold">Type</th>
                    <th className="py-3 pr-4 font-semibold">Prix</th>
                    <th className="py-3 pr-4 font-semibold">Exonération</th>
                    <th className="py-3 pr-4 font-semibold">Étape</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dossiers.map((dossier) => {
                    const fuelType = dossier.vehicle?.fuelType?.toLowerCase() || ""
                    const isElectric = fuelType.includes("electric") || fuelType.includes("électrique")
                    const isHybrid = fuelType.includes("hybrid") || fuelType.includes("hybride")
                    
                    // Estimate exoneration
                    let exoneration = 0
                    if (dossier.vehicle?.price) {
                      const exonerationRate = isElectric ? 1.0 : 0.65
                      const estimatedTax = dossier.vehicle.price * 0.3
                      exoneration = estimatedTax * exonerationRate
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
                          {isElectric ? (
                            <Badge className="bg-amen-primary/10 text-amen-primary">
                              <Battery className="mr-1 h-3 w-3" />
                              100% Électrique
                            </Badge>
                          ) : isHybrid ? (
                            <Badge className="bg-amen-accent/10 text-amen-accent">
                              <Zap className="mr-1 h-3 w-3" />
                              Hybride
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                              Non défini
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {dossier.vehicle?.price ? (
                            <div className="font-medium text-amen-text-dark">
                              {dossier.vehicle.price.toLocaleString()} {dossier.vehicle.currency || "USD"}
                            </div>
                          ) : (
                            <span className="text-amen-text-soft">-</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {exoneration > 0 ? (
                            <div className="font-semibold text-green-600">
                              {exoneration.toLocaleString()} TND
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

