"use server"

import { updateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import { getOrCreateSettings } from "@/app/actions/settings"
import { revalidatePath } from "next/cache"

export async function saveEmailTemplate(
  locale: string,
  templateId: string,
  subject: string,
  body: string
) {
  const { settings } = await getOrCreateSettings(BusinessUnit.AMEN)
  const data = (settings.data as any) || {}

  const emailTemplates = data.emailTemplates || {}
  if (!emailTemplates[locale]) {
    emailTemplates[locale] = {}
  }
  emailTemplates[locale][templateId] = { subject, body }

  const payload = {
    ...data,
    emailTemplates,
  }
  await updateSettings(BusinessUnit.AMEN, payload)
  revalidatePath("/admin/amen/settings")
  return { success: true }
}
