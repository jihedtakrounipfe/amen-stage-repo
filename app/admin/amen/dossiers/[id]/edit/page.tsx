import { requirePermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { redirect, notFound } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { BusinessUnit, DossierStatus, RegimeType } from "@prisma/client"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

export const dynamic = 'force-dynamic'

export default async function EditAmenDossierPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("amen:dossiers:update")
  const { id } = await params

  const dossier = await prisma.dossier.findUnique({
    where: { id },
    include: {
      user: true,
      vehicle: true,
    },
  })

  if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
    notFound()
  }

  const users = await prisma.user.findMany({
    orderBy: { email: "asc" },
    take: 100,
  })

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  async function updateDossier(formData: FormData) {
    "use server"
    const { getSessionUser, assertPermission } = await import("@/lib/rbac")
    const { prisma } = await import("@/lib/prisma")
    const { redirect } = await import("next/navigation")
    const { revalidatePath } = await import("next/cache")
    
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:update")

    const userId = String(formData.get("userId") || "")
    const vehicleId = formData.get("vehicleId") ? String(formData.get("vehicleId")) : null
    const regimeType = formData.get("regimeType") ? String(formData.get("regimeType")) as RegimeType : RegimeType.STANDARD
    const status = formData.get("status") ? String(formData.get("status")) as DossierStatus : dossier.status
    const notes = formData.get("notes") ? String(formData.get("notes")) : null

    if (!userId) {
      redirect(`/admin/amen/dossiers/${id}/edit?error=user_required`)
      return
    }

    await prisma.dossier.update({
      where: { id },
      data: {
        userId,
        vehicleId,
        regimeType,
        status,
        notes,
      },
    })

    revalidatePath(`/admin/amen/dossiers/${id}`)
    revalidatePath("/admin/amen/dossiers")
    redirect(`/admin/amen/dossiers/${id}`)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href={`/admin/amen/dossiers/${id}`}>
          <Button variant="outline" size="sm" className="border-amen-gray-dark dark:border-slate-600 text-amen-text-light dark:text-slate-400 hover:bg-amen-bg-soft dark:hover:bg-slate-700">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-amen-text-dark dark:text-slate-100 mb-2 font-serif">Modifier le Dossier</h1>
          <p className="text-amen-text-light dark:text-slate-400">Modifier les informations du dossier</p>
        </div>
      </div>

      {/* Form */}
      <Card className="bg-amen-bg-card dark:bg-slate-800 border-amen-gray-dark dark:border-slate-700">
        <CardHeader>
          <CardTitle className="text-amen-text-dark dark:text-slate-100">Informations du Dossier</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateDossier} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="userId" className="text-amen-text-dark dark:text-slate-100">Client *</Label>
                <select
                  id="userId"
                  name="userId"
                  required
                  defaultValue={dossier.userId}
                  className="h-10 w-full rounded-md border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-3 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-1 focus:ring-amen-primary"
                >
                  <option value="">Sélectionner un client</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name || user.email} {user.email && user.name ? `(${user.email})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="vehicleId" className="text-amen-text-dark dark:text-slate-100">Véhicule</Label>
                <select
                  id="vehicleId"
                  name="vehicleId"
                  defaultValue={dossier.vehicleId || ""}
                  className="h-10 w-full rounded-md border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-3 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-1 focus:ring-amen-primary"
                >
                  <option value="">Aucun véhicule</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.brand} {vehicle.model} ({vehicle.year})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="regimeType" className="text-amen-text-dark dark:text-slate-100">Régime</Label>
                <select
                  id="regimeType"
                  name="regimeType"
                  defaultValue={dossier.regimeType || RegimeType.STANDARD}
                  className="h-10 w-full rounded-md border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-3 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-1 focus:ring-amen-primary"
                >
                  <option value={RegimeType.STANDARD}>Standard</option>
                  <option value={RegimeType.FCR}>FCR</option>
                  <option value={RegimeType.ELECTRIC_HYBRID}>Électrique/Hybride</option>
                  <option value={RegimeType.FAMILLE}>Voiture FAMILLE</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status" className="text-amen-text-dark dark:text-slate-100">Statut</Label>
                <select
                  id="status"
                  name="status"
                  defaultValue={dossier.status}
                  className="h-10 w-full rounded-md border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-3 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-1 focus:ring-amen-primary"
                >
                  {Object.values(DossierStatus).map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-amen-text-dark dark:text-slate-100">Notes</Label>
              <Textarea
                id="notes"
                name="notes"
                defaultValue={dossier.notes || ""}
                className="min-h-32 border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 text-amen-text-dark dark:text-slate-100"
                placeholder="Ajoutez des notes sur ce dossier..."
              />
            </div>

            <div className="flex justify-end gap-3">
              <Link href={`/admin/amen/dossiers/${id}`}>
                <Button type="button" variant="outline" className="border-amen-gray-dark dark:border-slate-600 text-amen-text-light dark:text-slate-400 hover:bg-amen-bg-soft dark:hover:bg-slate-700">
                  Annuler
                </Button>
              </Link>
              <Button type="submit" className="bg-amen-primary hover:bg-amen-primary-dark text-white">
                Enregistrer les modifications
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
