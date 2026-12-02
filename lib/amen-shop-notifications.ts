import { BusinessUnit } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getEmailConfig, sendEmail } from "@/lib/email-service"

export const REQUEST_STATUS_LABELS: Record<string, string> = {
  NEW: "En attente",
  PROCESSED: "Traitée",
  CONVERTED: "Convertie en devis",
  ARCHIVED: "Archivée",
}

export async function createAmenShopNotification(input: {
  customerId: string
  type: string
  title: string
  body?: string | null
  requestId?: string | null
}) {
  return prisma.amenShopNotification.create({
    data: {
      customerId: input.customerId,
      type: input.type,
      title: input.title,
      body: input.body || null,
      requestId: input.requestId || null,
    },
  })
}

export async function notifyAmenShopCustomerAboutRequest(input: {
  customerId: string
  email: string
  name: string
  requestId: string
  title: string
  body: string
  type: "REQUEST_STATUS" | "REQUEST_REPLY"
}) {
  await createAmenShopNotification({
    customerId: input.customerId,
    type: input.type,
    title: input.title,
    body: input.body,
    requestId: input.requestId,
  })

  try {
    const config = await getEmailConfig(BusinessUnit.AMEN)
    const html = `
      <div style="font-family:system-ui,sans-serif;line-height:1.5;color:#1f2937">
        <p>Bonjour ${escapeHtml(input.name)},</p>
        <p><strong>${escapeHtml(input.title)}</strong></p>
        <p>${escapeHtml(input.body).replace(/\n/g, "<br/>")}</p>
        <p style="margin-top:1.5rem;font-size:0.9rem;color:#6b7280">
          Connectez-vous à votre espace Amen Shop pour voir le détail.
        </p>
      </div>
    `
    await sendEmail(config, input.email, `[Amen Shop] ${input.title}`, html, input.name)
  } catch (error) {
    console.error("Amen Shop customer email failed:", error)
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** Rattache les anciennes demandes guest (même e-mail) au compte. */
export async function attachAmenShopRequestsByEmail(customerId: string, email: string) {
  await prisma.quoteRequest.updateMany({
    where: {
      businessUnit: BusinessUnit.AMEN,
      source: "amen_shop",
      email,
      amenShopCustomerId: null,
    },
    data: { amenShopCustomerId: customerId },
  })
}
