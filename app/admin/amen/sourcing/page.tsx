import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit, DossierStep } from "@prisma/client"
import { Search, Package, DollarSign, FileText } from "lucide-react"
import Link from "next/link"

export default async function SourcingPage() {
  await requirePermission("amen:sourcing:read")

  const dossiers = await prisma.dossier.findMany({
    where: { 
      businessUnit: BusinessUnit.AMEN,
      currentStep: { in: [DossierStep.SOURCING, DossierStep.CONSEIL] }
    },
    include: {
      user: true,
      vehicle: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })

  // Get sourcing statistics
  let totalValue = 0
  let withSupplier = 0
  dossiers.forEach(dossier => {
    if (dossier.sourcingData) {
      try {
        const sourcing = typeof dossier.sourcingData === 'string' ? JSON.parse(dossier.sourcingData) : dossier.sourcingData
        if (sourcing.prix) {
          totalValue += Number(sourcing.prix) || 0
        }
        if (sourcing.fournisseur) {
          withSupplier++
        }
      } catch {
        // Ignore parse errors
      }
    }
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Sourcing Élite</h1>
        <p className="text-amen-text-light">
          Gestion des fournisseurs partenaires et suivi des demandes de sourcing
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Dossiers en sourcing</CardTitle>
            <Search className="h-4 w-4 text-amen-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-text-dark">{dossiers.length}</div>
            <p className="text-xs text-amen-text-light mt-1">Dossiers actifs</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Avec fournisseur</CardTitle>
            <Package className="h-4 w-4 text-amen-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-accent">{withSupplier}</div>
            <p className="text-xs text-amen-text-light mt-1">Fournisseurs assignés</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Valeur totale</CardTitle>
            <DollarSign className="h-4 w-4 text-amen-primary-light" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-primary-light">
              {totalValue.toLocaleString()} USD
            </div>
            <p className="text-xs text-amen-text-light mt-1">Valeur des commandes</p>
          </CardContent>
        </Card>
      </div>

      {/* Dossiers List */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Dossiers en sourcing</CardTitle>
        </CardHeader>
        <CardContent>
          {dossiers.length === 0 ? (
            <div className="text-center py-12">
              <Search className="h-12 w-12 text-amen-text-soft mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun dossier en sourcing.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark text-left text-amen-text-light">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule recherché</th>
                    <th className="py-3 pr-4 font-semibold">Fournisseur</th>
                    <th className="py-3 pr-4 font-semibold">Prix négocié</th>
                    <th className="py-3 pr-4 font-semibold">Étape</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dossiers.map((dossier) => {
                    let sourcing: any = null
                    if (dossier.sourcingData) {
                      try {
                        sourcing = typeof dossier.sourcingData === 'string' ? JSON.parse(dossier.sourcingData) : dossier.sourcingData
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
                            <span className="text-amen-text-soft">À définir</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {sourcing?.fournisseur ? (
                            <div className="font-medium text-amen-text-dark">{sourcing.fournisseur}</div>
                          ) : (
                            <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                              Non assigné
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {sourcing?.prix ? (
                            <div className="font-semibold text-amen-primary">
                              {Number(sourcing.prix).toLocaleString()} {sourcing.devise || "USD"}
                            </div>
                          ) : (
                            <span className="text-amen-text-soft">-</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge className="bg-amen-primary/10 text-amen-primary">
                            {dossier.currentStep}
                          </Badge>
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

