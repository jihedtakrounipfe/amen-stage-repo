import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { BusinessUnit } from "@prisma/client"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

export const dynamic = 'force-dynamic'

export default async function NewPartnerPage() {
  await requirePermission("amen:partenaires:manage")

  async function createPartner(formData: FormData) {
    "use server"
    const { getSessionUser, assertPermission } = await import("@/lib/rbac")
    const { prisma } = await import("@/lib/prisma")
    const { redirect } = await import("next/navigation")
    
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:partenaires:manage")

    const name = String(formData.get("name") || "")
    const type = String(formData.get("type") || "TRANSITAIRE")
    const email = formData.get("email") ? String(formData.get("email")) : null
    const phone = formData.get("phone") ? String(formData.get("phone")) : null
    const notes = formData.get("notes") ? String(formData.get("notes")) : null

    if (!name) {
      redirect("/admin/amen/partenaires/new?error=name_required")
      return
    }

    const contactInfo = {
      email: email || undefined,
      phone: phone || undefined,
    }

    await prisma.logisticPartner.create({
      data: {
        name,
        type,
        businessUnit: BusinessUnit.AMEN,
        contactInfo,
        isActive: true,
        notes,
      },
    })

    redirect("/admin/amen/partenaires")
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/amen/partenaires">
          <Button variant="outline" size="sm" className="border-amen-gray-dark text-amen-text-light hover:bg-amen-bg-soft">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">Nouveau Partenaire Logistique</h1>
          <p className="text-amen-text-light">Ajouter un nouveau partenaire logistique</p>
        </div>
      </div>

      {/* Form */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Informations du Partenaire</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createPartner} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-amen-text-dark">Nom *</Label>
                <Input
                  id="name"
                  name="name"
                  required
                  className="border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                  placeholder="Nom du partenaire"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="type" className="text-amen-text-dark">Type</Label>
                <select
                  id="type"
                  name="type"
                  defaultValue="TRANSITAIRE"
                  className="h-10 w-full rounded-md border border-amen-gray-dark bg-amen-bg-card px-3 text-sm text-amen-text-dark focus:border-amen-primary focus:ring-1 focus:ring-amen-primary"
                >
                  <option value="TRANSITAIRE">Transitaire</option>
                  <option value="DOUANE">Douane</option>
                  <option value="TRANSPORTEUR">Transporteur</option>
                  <option value="AUTRE">Autre</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-amen-text-dark">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  className="border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                  placeholder="email@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-amen-text-dark">Téléphone</Label>
                <Input
                  id="phone"
                  name="phone"
                  className="border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                  placeholder="+216 XX XXX XXX"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-amen-text-dark">Notes</Label>
              <Textarea
                id="notes"
                name="notes"
                className="min-h-32 border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                placeholder="Ajoutez des notes sur ce partenaire..."
              />
            </div>

            <div className="flex justify-end gap-3">
              <Link href="/admin/amen/partenaires">
                <Button type="button" variant="outline" className="border-amen-gray-dark text-amen-text-light hover:bg-amen-bg-soft">
                  Annuler
                </Button>
              </Link>
              <Button type="submit" className="bg-amen-primary hover:bg-amen-primary-dark text-white">
                Créer le partenaire
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

