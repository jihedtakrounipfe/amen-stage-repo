import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit, RegimeType } from "@prisma/client"
import { Users, FileCheck, CheckCircle2, Clock, AlertCircle } from "lucide-react"
import Link from "next/link"

export default async function VoitureFamillePage() {
  await requirePermission("amen:voiture-famille:read")

  const dossiers = await prisma.dossier.findMany({
    where: { 
      businessUnit: BusinessUnit.AMEN,
      regimeType: RegimeType.FAMILLE
    },
    include: {
      user: true,
      vehicle: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })

  const [eligibles, enTraitement, approuves] = await Promise.all([
    prisma.dossier.count({
      where: {
        businessUnit: BusinessUnit.AMEN,
        regimeType: RegimeType.FAMILLE,
        // Assuming eligible is stored in a JSON field
      }
    }),
    prisma.dossier.count({
      where: {
        businessUnit: BusinessUnit.AMEN,
        regimeType: RegimeType.FAMILLE,
        status: { in: ["EN_COURS", "SOURCING"] }
      }
    }),
    prisma.dossier.count({
      where: {
        businessUnit: BusinessUnit.AMEN,
        regimeType: RegimeType.FAMILLE,
        status: "VALIDE"
      }
    }),
  ])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Voiture FAMILLE</h1>
        <p className="text-amen-text-light">
          Suivi du programme gouvernemental &quot;Voiture pour chaque famille&quot;
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Total dossiers</CardTitle>
            <Users className="h-4 w-4 text-amen-primary-light" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-text-dark">{dossiers.length}</div>
            <p className="text-xs text-amen-text-light mt-1">Dossiers FAMILLE</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">En traitement</CardTitle>
            <Clock className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{enTraitement}</div>
            <p className="text-xs text-amen-text-light mt-1">Par Amen Global Assistance</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Approuvés</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{approuves}</div>
            <p className="text-xs text-amen-text-light mt-1">Par les autorités</p>
          </CardContent>
        </Card>
      </div>

      {/* Dossiers List */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Dossiers Voiture FAMILLE</CardTitle>
        </CardHeader>
        <CardContent>
          {dossiers.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-amen-text-soft mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun dossier Voiture FAMILLE.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-amen-gray-dark text-left text-amen-text-light">
                    <th className="py-3 pr-4 font-semibold">Client</th>
                    <th className="py-3 pr-4 font-semibold">Véhicule</th>
                    <th className="py-3 pr-4 font-semibold">Éligibilité</th>
                    <th className="py-3 pr-4 font-semibold">Statut</th>
                    <th className="py-3 pr-4 font-semibold">Statut autorités</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dossiers.map((dossier) => {
                    // Try to parse famille data if exists
                    let familleData: any = null
                    // We could add a familleData field or use notes/other JSON fields
                    // For now, we'll show basic info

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
                          <Badge className="bg-amen-primary-light/10 text-amen-primary-light">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Éligible
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge className="bg-amen-primary/10 text-amen-primary">
                            {dossier.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          {dossier.status === "VALIDE" ? (
                            <Badge className="bg-green-100 text-green-700">
                              <CheckCircle2 className="mr-1 h-3 w-3" />
                              Approuvé
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                              <Clock className="mr-1 h-3 w-3" />
                              En attente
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

