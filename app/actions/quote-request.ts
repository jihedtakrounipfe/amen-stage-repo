"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit } from "@prisma/client"
import { getEmailConfig, sendEmail } from "@/lib/email-service"
import { getTradingSiteUrl } from "@/lib/trading-site-url"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { escapeHtml, escapeHtmlMultiline, headerSafe, safeHref } from "@/lib/appsec-output"
import { parsePublicQuoteRequest } from "@/lib/appsec-validation"

async function requireQuoteRequestPermission(permission: "trading:devis:read" | "trading:devis:update") {
  const user = await getSessionUser()
  await assertPermission(user.id, permission)
}

/**
 * Créer une demande de devis depuis le site
 */
export async function createQuoteRequest(input: {
  name: string
  email: string
  phone?: string
  whatsapp?: string
  message?: string
  vehicleId?: string
  destinationCountry?: string
  source?: string
  metadata?: any
}) {
  const parsed = parsePublicQuoteRequest(input)
  if ("error" in parsed) return { error: parsed.error }
  const data = parsed.value
  try {
    // Créer la demande
    const request = await prisma.quoteRequest.create({
      data: {
        businessUnit: BusinessUnit.TRADING,
        name: data.name,
        email: data.email,
        phone: data.phone,
        whatsapp: data.whatsapp,
        message: data.message,
        vehicleId: data.vehicleId,
        destinationCountry: data.destinationCountry,
        source: data.source,
        metadata: data.metadata,
        status: "NEW"
      },
      include: {
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            price: true
          }
        }
      }
    })

    // Envoyer email de notification à l'admin
    await sendQuoteRequestNotificationEmail(request)

    return { success: true, request: { id: request.id, status: request.status } }
  } catch (error: any) {
    console.error("Error creating quote request:", error)
    return { error: "Erreur lors de la création de la demande" }
  }
}

/**
 * Marquer une demande comme traitée
 */
export async function markQuoteRequestAsProcessed(requestId: string) {
  await requireQuoteRequestPermission("trading:devis:update")
  try {
    const request = await prisma.quoteRequest.update({
      where: { id: requestId },
      data: {
        status: "PROCESSED",
        processedAt: new Date()
      }
    })

    revalidatePath("/admin/trading/quote-requests")
    return { success: true, request }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Lier une demande à un devis créé
 */
export async function linkQuoteRequestToQuote(requestId: string, quoteId: string) {
  await requireQuoteRequestPermission("trading:devis:update")
  try {
    const request = await prisma.quoteRequest.update({
      where: { id: requestId },
      data: {
        status: "CONVERTED",
        convertedToQuoteId: quoteId,
        processedAt: new Date()
      }
    })

    revalidatePath("/admin/trading/quote-requests")
    revalidatePath(`/admin/trading/facturation/devis/${quoteId}`)
    return { success: true, request }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Récupérer les demandes de devis avec filtres
 */
export async function getQuoteRequests(filters?: {
  status?: string
  vehicleId?: string
  email?: string
  startDate?: Date
  endDate?: Date
  limit?: number
}) {
  await requireQuoteRequestPermission("trading:devis:read")
  try {
    const where: any = {
      businessUnit: BusinessUnit.TRADING
    }

    if (filters?.status) {
      where.status = filters.status
    }

    if (filters?.vehicleId) {
      where.vehicleId = filters.vehicleId
    }

    if (filters?.email) {
      where.email = { contains: filters.email, mode: 'insensitive' }
    }

    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {}
      if (filters.startDate) {
        where.createdAt.gte = filters.startDate
      }
      if (filters.endDate) {
        where.createdAt.lte = filters.endDate
      }
    }

    const requests = await prisma.quoteRequest.findMany({
      where,
      include: {
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            price: true
          }
        },
        convertedToQuote: {
          select: {
            id: true,
            number: true,
            status: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: Math.min(Math.max(Number(filters?.limit) || 100, 1), 500)
    })

    return { success: true, requests }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Récupérer une demande par ID
 */
export async function getQuoteRequestById(requestId: string) {
  await requireQuoteRequestPermission("trading:devis:read")
  try {
    const request = await prisma.quoteRequest.findUnique({
      where: { id: requestId },
      include: {
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            price: true,
            condition: true,
            fuelType: true,
            transmission: true
          }
        },
        convertedToQuote: {
          select: {
            id: true,
            number: true,
            status: true,
            amount: true,
            currency: true
          }
        }
      }
    })

    if (!request) {
      return { error: "Demande introuvable" }
    }

    return { success: true, request }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Envoyer un email de notification pour une nouvelle demande de devis
 */
async function sendQuoteRequestNotificationEmail(request: any) {
  try {
    const config = await getEmailConfig(BusinessUnit.TRADING)
    const siteUrl = getTradingSiteUrl()
    const vehicleInfo = request.vehicle 
      ? `${request.vehicle.brand} ${request.vehicle.model} ${request.vehicle.year}` 
      : "Non spécifié"
    const vehicleUrl = request.vehicle
      ? `${siteUrl}/trading/vehicles/${request.vehicle.id}`
      : null

    const subject = headerSafe(`Nouvelle demande de devis - ${request.name}`)
    const html = `
      <h2>Nouvelle demande de devis</h2>
      <p>Un client a demandé un devis depuis le site Tritonis Motors.</p>

      <h3>Informations du client</h3>
      <p><strong>Nom :</strong> ${escapeHtml(request.name)}</p>
      <p><strong>Email :</strong> <a href="mailto:${escapeHtml(encodeURIComponent(request.email).replace(/%40/g, "@"))}">${escapeHtml(request.email)}</a></p>
      ${request.phone ? `<p><strong>Téléphone :</strong> ${escapeHtml(request.phone)}</p>` : ''}
      ${request.destinationCountry ? `<p><strong>Pays de destination :</strong> ${escapeHtml(request.destinationCountry)}</p>` : ''}
      ${request.message ? `<p><strong>Message :</strong><br>${escapeHtmlMultiline(request.message)}</p>` : ''}

      <h3>Véhicule demandé</h3>
      <p><strong>Véhicule :</strong> ${escapeHtml(vehicleInfo)}</p>
      ${vehicleUrl ? `<p><a href="${safeHref(vehicleUrl)}">Voir le véhicule demandé</a></p>` : '<p>Aucun véhicule lié.</p>'}
    `

    // Envoyer à l'email configuré pour Trading
    await sendEmail(
      config,
      config.from.email, // Envoyer à l'admin
      subject,
      html,
      "Admin"
    )
  } catch (error: any) {
    console.error("Error sending quote request notification email:", error)
    // Ne pas bloquer la création de la demande si l'email échoue
  }
}
