"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { getCompanyName, getLegalName } from "@/lib/brand"
import { BusinessUnit } from "@prisma/client"
import { revalidatePath } from "next/cache"

export type SiteSettingsData = {
  companyName?: string
  email?: string
  phone?: string
  whatsapp?: string
  address?: string
  socials?: {
    facebook?: string
    instagram?: string
    linkedin?: string
    tiktok?: string
    youtube?: string
  }
  seo?: {
    title?: string
    description?: string
  }
  // Informations exportateur
  exportCompanyName?: string
  exportAddress?: string
  exportCity?: string
  exportPostalCode?: string
  exportCountry?: string
  exportRegistrationNumber?: string
  exportEORI?: string
  exportVATNumber?: string
  exportDubaiLicense?: string
  exportPhone?: string
  exportEmail?: string
  exportWebsite?: string
  // Informations bancaires
  bankName?: string
  bankAddress?: string
  bankIBAN?: string
  bankSWIFT?: string
  bankAccountCurrency?: string
  // Configuration SMTP
  smtp?: {
    provider?: string
    host?: string
    port?: number
    secure?: boolean
    user?: string
    pass?: string
    fromEmail?: string
    fromName?: string
  }
  // Templates emails multilingues
  emailTemplates?: {
    [locale: string]: {
      [templateId: string]: {
        subject: string
        body: string
      }
    }
  }
}

const defaultSettings: Record<BusinessUnit, SiteSettingsData> = {
  TRADING: {
    companyName: getCompanyName("trading"),
    exportCompanyName: getLegalName("trading"),
    email: "contact@tritonis.ca",
    phone: "",
    whatsapp: "",
    address: "Canada",
    socials: {},
    seo: {},
  },
  AMEN: {
    companyName: "Amen Global Assistance",
    email: "contact@amenglobal.tn",
    phone: "+216 55 043 023",
    whatsapp: "+216 55 043 023",
    socials: {},
    seo: {},
    smtp: {
      provider: "smtp",
      host: "smtp.mail.ovh.net",
      port: 587,
      secure: false,
      user: "contact@amenglobal.tn",
      fromEmail: "contact@amenglobal.tn",
      fromName: "Amen Global Assistance",
    },
  },
}

export async function getOrCreateSettings(businessUnit: BusinessUnit) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${businessUnit.toLowerCase()}:settings:read`)

  const record = await prisma.siteSetting.upsert({
    where: { businessUnit },
    create: { businessUnit, data: defaultSettings[businessUnit] as any },
    update: {},
  })

  return { success: true, settings: record }
}

export async function updateSettings(
  businessUnit: BusinessUnit,
  data: SiteSettingsData
) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${businessUnit.toLowerCase()}:settings:update`)

  const record = await prisma.siteSetting.upsert({
    where: { businessUnit },
    create: { businessUnit, data: data as any },
    update: { data: data as any },
  })

  revalidatePath(`/admin/${businessUnit.toLowerCase()}/settings`)
  return { success: true, settings: record }
}




