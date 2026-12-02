import { updateUserAction } from "@/app/actions/rbac"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, UserRole } from "@prisma/client"
import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { EditClientForm } from "./EditClientForm"

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:users:update")
  const { id } = await params

  const client = await prisma.user.findUnique({
    where: { id, role: UserRole.CLIENT },
  })

  if (!client) {
    notFound()
  }

  const clientData = (client.clientData as any) || {}

  async function update(formData: FormData) {
    "use server"
    const email = String(formData.get("email") || "").trim()
    const name = String(formData.get("name") || "").trim()
    const password = String(formData.get("password") || "").trim()

    // Récupérer toutes les informations client
    const updatedClientData: any = {
      phone: String(formData.get("phone") || "").trim() || undefined,
      whatsapp: String(formData.get("whatsapp") || "").trim() || undefined,
      address: String(formData.get("address") || "").trim() || undefined,
      postalCode: String(formData.get("postalCode") || "").trim() || undefined,
      city: String(formData.get("city") || "").trim() || undefined,
      country: String(formData.get("country") || "").trim() || undefined,
      companyName: String(formData.get("companyName") || "").trim() || undefined,
      taxId: String(formData.get("taxId") || "").trim() || undefined,
      billingAddress: String(formData.get("billingAddress") || "").trim() || undefined,
      billingCity: String(formData.get("billingCity") || "").trim() || undefined,
      billingPostalCode: String(formData.get("billingPostalCode") || "").trim() || undefined,
      billingCountry: String(formData.get("billingCountry") || "").trim() || undefined,
      // Informations bancaires
      bankingInfo: {
        bankName: String(formData.get("bankName") || "").trim() || undefined,
        bankAddress: String(formData.get("bankAddress") || "").trim() || undefined,
        iban: String(formData.get("iban") || "").trim() || undefined,
        swift: String(formData.get("swift") || "").trim() || undefined,
        currency: String(formData.get("bankCurrency") || "USD").trim(),
        accountNumber: String(formData.get("accountNumber") || "").trim() || undefined,
      },
    }

    // Nettoyer les objets vides
    if (!updatedClientData.bankingInfo.bankName && !updatedClientData.bankingInfo.iban) {
      delete updatedClientData.bankingInfo
    } else {
      // Nettoyer les champs vides dans bankingInfo
      Object.keys(updatedClientData.bankingInfo).forEach((key) => {
        if (!updatedClientData.bankingInfo[key]) {
          delete updatedClientData.bankingInfo[key]
        }
      })
    }

    // Supprimer les propriétés undefined
    Object.keys(updatedClientData).forEach((key) => {
      if (updatedClientData[key] === undefined) {
        delete updatedClientData[key]
      }
    })

    await updateUserAction({
      businessUnit: BusinessUnit.TRADING,
      userId: id,
      email,
      name: name || undefined,
      password: password || undefined,
      clientData: Object.keys(updatedClientData).length > 0 ? updatedClientData : null,
    })

    redirect(`/admin/trading/clients/${id}`)
  }

  const initialData = {
    email: client.email,
    name: client.name,
    phone: clientData.phone,
    whatsapp: clientData.whatsapp,
    address: clientData.address,
    postalCode: clientData.postalCode,
    city: clientData.city,
    country: clientData.country,
    companyName: clientData.companyName,
    taxId: clientData.taxId,
    billingAddress: clientData.billingAddress,
    billingCity: clientData.billingCity,
    billingPostalCode: clientData.billingPostalCode,
    billingCountry: clientData.billingCountry,
    bankingInfo: clientData.bankingInfo || null,
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Modifier le client
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Modifier les informations du client {client.name || client.email}
          </p>
        </div>
        <Link
          href={`/admin/trading/clients/${id}`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour
        </Link>
      </div>

      <EditClientForm updateAction={update} initialData={initialData} clientId={id} />
    </div>
  )
}
