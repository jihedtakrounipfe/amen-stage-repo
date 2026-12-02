"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, PartnerType } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"

export async function createPartner(data: {
  type: PartnerType
  name: string
  email?: string
  phone?: string
  address?: any
  taxId?: string
  registrationNumber?: string
  contactPerson?: string
  notes?: string
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:partenaires:create`)

    const partner = await prisma.businessPartner.create({
      data: {
        businessUnit: bu,
        type: data.type,
        name: data.name,
        email: data.email,
        phone: data.phone,
        address: data.address,
        taxId: data.taxId,
        registrationNumber: data.registrationNumber,
        contactPerson: data.contactPerson,
        notes: data.notes,
        isActive: true,
      },
    })

    revalidatePath(`/admin/${bu.toLowerCase()}/partenaires`)
    return { success: true, partner }
  } catch (error: any) {
    console.error("Error creating partner:", error)
    return { error: error.message || "Erreur lors de la création du partenaire" }
  }
}

export async function updatePartner(
  id: string,
  data: {
    type?: PartnerType
    name?: string
    email?: string
    phone?: string
    address?: any
    taxId?: string
    registrationNumber?: string
    contactPerson?: string
    notes?: string
    isActive?: boolean
  }
) {
  try {
    const user = await getSessionUser()
    const partner = await prisma.businessPartner.findUnique({ where: { id } })
    if (!partner) {
      return { error: "Partenaire introuvable" }
    }

    await assertPermission(
      user.id,
      `${partner.businessUnit.toLowerCase()}:partenaires:update`
    )

    const updated = await prisma.businessPartner.update({
      where: { id },
      data,
    })

    revalidatePath(`/admin/${partner.businessUnit.toLowerCase()}/partenaires`)
    return { success: true, partner: updated }
  } catch (error: any) {
    console.error("Error updating partner:", error)
    return { error: error.message || "Erreur lors de la mise à jour du partenaire" }
  }
}

export async function deletePartner(id: string) {
  try {
    const user = await getSessionUser()
    const partner = await prisma.businessPartner.findUnique({ where: { id } })
    if (!partner) {
      return { error: "Partenaire introuvable" }
    }

    await assertPermission(
      user.id,
      `${partner.businessUnit.toLowerCase()}:partenaires:delete`
    )

    await prisma.businessPartner.delete({ where: { id } })
    revalidatePath(`/admin/${partner.businessUnit.toLowerCase()}/partenaires`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting partner:", error)
    return { error: error.message || "Erreur lors de la suppression du partenaire" }
  }
}


