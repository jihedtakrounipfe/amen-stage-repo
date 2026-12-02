import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BusinessUnit } from "@prisma/client"
import { Handshake, Truck, Mail, Phone, CheckCircle2, XCircle } from "lucide-react"
import Link from "next/link"

export default async function PartenairesPage() {
  await requirePermission("amen:partenaires:read")

  const partenaires = await prisma.logisticPartner.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    include: {
      _count: {
        select: { dossiers: true }
      }
    },
    orderBy: { name: "asc" },
  })

  const dossiersAvecPartenaire = await prisma.dossier.count({
    where: {
      businessUnit: BusinessUnit.AMEN,
      partnerId: { not: null }
    }
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Partenaires Logistiques</h1>
          <p className="text-amen-text-light">
            Gestion des transitaires et suivi des expéditions
          </p>
        </div>
        <Link href="/admin/amen/partenaires/new">
          <Button className="bg-amen-primary hover:bg-amen-primary-dark text-white">
            <Handshake className="mr-2 h-4 w-4" />
            Nouveau partenaire
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Partenaires actifs</CardTitle>
            <Handshake className="h-4 w-4 text-amen-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-text-dark">
              {partenaires.filter(p => p.isActive).length}
            </div>
            <p className="text-xs text-amen-text-light mt-1">Sur {partenaires.length} total</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Dossiers assignés</CardTitle>
            <Truck className="h-4 w-4 text-amen-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-accent">{dossiersAvecPartenaire}</div>
            <p className="text-xs text-amen-text-light mt-1">Avec partenaire logistique</p>
          </CardContent>
        </Card>

        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-amen-text-dark">Total partenaires</CardTitle>
            <Handshake className="h-4 w-4 text-amen-primary-light" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amen-primary-light">{partenaires.length}</div>
            <p className="text-xs text-amen-text-light mt-1">Tous partenaires</p>
          </CardContent>
        </Card>
      </div>

      {/* Partenaires List */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Liste des Partenaires</CardTitle>
        </CardHeader>
        <CardContent>
          {partenaires.length === 0 ? (
            <div className="text-center py-12">
              <Handshake className="h-12 w-12 text-amen-text-soft mx-auto mb-4" />
              <p className="text-amen-text-light">Aucun partenaire logistique.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {partenaires.map((partenaire) => {
                const contactInfo = partenaire.contactInfo as any
                return (
                  <Card key={partenaire.id} className="bg-amen-bg-soft border-amen-gray-dark">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-amen-text-dark mb-1">{partenaire.name}</CardTitle>
                          <Badge className="bg-amen-primary/10 text-amen-primary text-xs">
                            {partenaire.type}
                          </Badge>
                        </div>
                        {partenaire.isActive ? (
                          <CheckCircle2 className="h-5 w-5 text-green-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-amen-text-soft" />
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {contactInfo?.email && (
                        <div className="flex items-center gap-2 text-sm text-amen-text-light">
                          <Mail className="h-4 w-4" />
                          <span>{contactInfo.email}</span>
                        </div>
                      )}
                      {contactInfo?.phone && (
                        <div className="flex items-center gap-2 text-sm text-amen-text-light">
                          <Phone className="h-4 w-4" />
                          <span>{contactInfo.phone}</span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-amen-gray-dark">
                        <div className="text-xs text-amen-text-soft">
                          {partenaire._count.dossiers} dossier{partenaire._count.dossiers > 1 ? 's' : ''} assigné{partenaire._count.dossiers > 1 ? 's' : ''}
                        </div>
                      </div>
                      <Link href={`/admin/amen/partenaires/${partenaire.id}`}>
                        <Button size="sm" variant="outline" className="w-full border-amen-primary text-amen-primary hover:bg-amen-primary/10">
                          Voir détails
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

