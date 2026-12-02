import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getActiveClientOperation, isOperationCompleted } from "@/app/actions/client-operation-status"

export default async function DashboardPage() {
  const session = await auth()

  if (!session?.user) {
    redirect("/amen/access")
  }

  // Rediriger les admins vers leur espace admin
  if (session.user.role === "ADMIN" || session.user.role === "AGENT") {
    redirect("/admin")
  }

  // Chercher d'abord une opération active (non terminée)
  const activeOperation = await getActiveClientOperation(session.user.id)

  // Si une opération active existe, rediriger directement vers elle
  if (activeOperation.operationId) {
    redirect(`/amen/operation/${activeOperation.operationId}`)
  }

  // Si aucune opération active, vérifier s'il y a des opérations terminées
  const dossiers = await prisma.dossier.findMany({
    where: { userId: session.user.id, businessUnit: "AMEN" },
    include: {
      vehicle: true,
      documents: {
        take: 3,
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  })

  const sales = await prisma.sale.findMany({
    where: { clientId: session.user.id },
    include: {
      vehicle: true,
      workflow: true,
    },
    orderBy: { updatedAt: "desc" },
  })

  // Si toutes les opérations sont terminées, rediriger vers la page de fin
  const allOperations = [
    ...dossiers.map((d) => ({ id: d.id, type: "dossier" as const, status: d.status })),
    ...sales.map((s) => ({ id: s.id, type: "sale" as const, status: s.status })),
  ]

  // Vérifier si toutes les opérations sont terminées
  if (allOperations.length > 0) {
    const allCompleted = await Promise.all(
      allOperations.map(async (op) => {
        const check = await isOperationCompleted(op.id)
        return check.completed
      })
    )

    if (allCompleted.every((completed) => completed)) {
      redirect("/amen/operation/completed")
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-12 px-4">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-amen-blue">
            Bienvenue, {session.user.name || session.user.email}
          </h1>
          <p className="mt-2 text-gray-600">
            Gérez vos dossiers et suivez l&apos;avancement de vos commandes
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-amen-blue">Mes opérations</h2>
          
          {allOperations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-gray-500">Aucune opération pour le moment</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* Afficher les dossiers */}
              {dossiers.map((dossier) => (
                <Card key={dossier.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <CardTitle className="text-amen-blue">
                      Dossier #{dossier.id.slice(0, 8)}
                    </CardTitle>
                    <CardDescription>
                      {dossier.vehicle
                        ? `${dossier.vehicle.brand} ${dossier.vehicle.model}`
                        : "Sans véhicule"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${
                          dossier.status === "LIVRE"
                            ? "bg-green-100 text-green-800"
                            : dossier.status === "VALIDE"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {dossier.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mb-4 text-sm text-gray-600">
                      {dossier.documents.length} document(s) déposé(s)
                    </p>
                    <Link href={`/amen/operation/${dossier.id}`}>
                      <Button variant="outline" className="w-full">
                        Voir le détail
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
              
              {/* Afficher les ventes */}
              {sales.map((sale) => (
                <Card key={sale.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <CardTitle className="text-amen-blue">
                      Vente #{sale.saleNumber}
                    </CardTitle>
                    <CardDescription>
                      {sale.vehicle
                        ? `${sale.vehicle.brand} ${sale.vehicle.model}`
                        : "Sans véhicule"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-4">
                      <span className="inline-block rounded-full px-3 py-1 text-sm font-medium bg-blue-100 text-blue-800">
                        {sale.status}
                      </span>
                    </div>
                    <Link href={`/amen/operation/${sale.id}`}>
                      <Button variant="outline" className="w-full">
                        Voir le détail
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

