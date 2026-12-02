"use server"

import { saveEmailTemplate } from "./SaveEmailTemplate"
import { redirect } from "next/navigation"

export async function saveEmailTemplateAction(formData: FormData) {
  const locale = String(formData.get("locale") || "fr")
  const templateId = String(formData.get("templateId") || "")
  const subject = String(formData.get("subject") || "").trim()
  const body = String(formData.get("body") || "").trim()
  
  await saveEmailTemplate(locale, templateId, subject, body)
  redirect(`/admin/amen/settings?tab=email-templates`)
}
