import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission, getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Save, CheckCircle2, XCircle } from "lucide-react"
import Link from "next/link"

export const dynamic = 'force-dynamic'

export default async function PartnerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("amen:partenaires:read")
  const { id } = await params

  const partner = await prisma.logisticPartner.findUnique({
    where: { id },
    include: {
      _count: {
        select: { dossiers: true }
      }
    },
  })

  if (!partner || partner.businessUnit !== BusinessUnit.AMEN) {
    notFound()
  }

  const contactInfo = partner.contactInfo as any || {}

  async function save(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:partenaires:manage")

    const name = String(formData.get("name") || partner.name)
    const type = String(formData.get("type") || partner.type)
    const email = formData.get("email") ? String(formData.get("email")) : null
    const phone = formData.get("phone") ? String(formData.get("phone")) : null
    const isActive = formData.get("isActive") === "on"
    const notes = formData.get("notes") ? String(formData.get("notes")) : null

    const contactInfo = {
      email: email || undefined,
      phone: phone || undefined,
    }

    await prisma.logisticPartner.update({
      where: { id },
      data: {
        name,
        type,
        contactInfo,
        isActive,
        notes,
      },
    })

    redirect(`/admin/amen/partenaires/${id}`)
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
        <div className="flex-1">
          <h1 className="text-3xl font-bold text-amen-text-dark mb-2 font-serif">{partner.name}</h1>
          <div className="flex items-center gap-2">
            <Badge className="bg-amen-primary/10 text-amen-primary">{partner.type}</Badge>
            {partner.isActive ? (
              <Badge className="bg-green-100 text-green-700">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Actif
              </Badge>
            ) : (
              <Badge variant="outline" className="border-amen-gray-dark text-amen-text-soft">
                <XCircle className="mr-1 h-3 w-3" />
                Inactif
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-1">
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardHeader>
            <CardTitle className="text-amen-text-dark">Dossiers assignés</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amen-primary">{partner._count.dossiers}</div>
            <p className="text-sm text-amen-text-light mt-1">Dossiers avec ce partenaire</p>
          </CardContent>
        </Card>
      </div>

      {/* Form */}
      <Card className="bg-amen-bg-card border-amen-gray-dark">
        <CardHeader>
          <CardTitle className="text-amen-text-dark">Modifier le Partenaire</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={save} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-amen-text-dark">Nom *</Label>
                <Input
                  id="name"
                  name="name"
                  defaultValue={partner.name}
                  required
                  className="border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="type" className="text-amen-text-dark">Type</Label>
                <select
                  id="type"
                  name="type"
                  defaultValue={partner.type}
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
                  defaultValue={contactInfo.email || ""}
                  className="border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-amen-text-dark">Téléphone</Label>
                <Input
                  id="phone"
                  name="phone"
                  defaultValue={contactInfo.phone || ""}
                  className="border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="isActive" className="text-amen-text-dark flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isActive"
                    name="isActive"
                    defaultChecked={partner.isActive}
                    className="h-4 w-4 rounded border-amen-gray-dark text-amen-primary focus:ring-amen-primary"
                  />
                  Partenaire actif
                </Label>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-amen-text-dark">Notes</Label>
              <Textarea
                id="notes"
                name="notes"
                defaultValue={partner.notes || ""}
                className="min-h-32 border-amen-gray-dark bg-amen-bg-card text-amen-text-dark"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" className="bg-amen-primary hover:bg-amen-primary-dark text-white">
                <Save className="mr-2 h-4 w-4" />
                Enregistrer
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}


