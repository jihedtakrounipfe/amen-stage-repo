"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, DossierStatus } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { getEmailConfig, sendEmail } from "@/lib/email-service"

export async function createAmenDossierFromOrder(orderId: string) {
  try {
    const user = await getSessionUser()
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true, vehicle: true },
    })

    if (!order) {
      return { error: "Commande introuvable" }
    }

    await assertPermission(user.id, "amen:dossiers:create")

    if (!order.userId) {
      return { error: "La commande doit être associée à un client" }
    }

    const dossier = await prisma.dossier.create({
      data: {
        businessUnit: BusinessUnit.AMEN,
        status: DossierStatus.NOUVEAU,
        userId: order.userId,
        vehicleId: order.vehicleId ?? undefined,
        notes: `Créé depuis la commande ${order.orderNumber}`,
      },
    })

    // Lier la commande au dossier
    await prisma.order.update({
      where: { id: orderId },
      data: { dossierId: dossier.id },
    })

    revalidatePath("/admin/amen/dossiers")
    revalidatePath("/admin/trading/commandes")
    return { success: true, dossier }
  } catch (error: any) {
    console.error("Error creating Amen dossier from order:", error)
    return { error: error.message || "Erreur lors de la création du dossier Amen" }
  }
}

export async function createAmenDossierFromShipment(shipmentId: string) {
  try {
    const user = await getSessionUser()
    const shipment = await prisma.shipment.findUnique({
      where: { id: shipmentId },
      include: { order: { include: { user: true } }, vehicle: true },
    })

    if (!shipment) {
      return { error: "Expédition introuvable" }
    }

    await assertPermission(user.id, "amen:dossiers:create")

    if (!shipment.order?.userId) {
      return { error: "L'expédition doit être associée à une commande avec un client" }
    }

    const dossier = await prisma.dossier.create({
      data: {
        businessUnit: BusinessUnit.AMEN,
        status: DossierStatus.TRANSPORT,
        userId: shipment.order.userId,
        vehicleId: shipment.vehicleId ?? undefined,
        notes: `Créé depuis l'expédition ${shipment.shipmentNumber}`,
      },
    })

    // Lier l'expédition au dossier via la commande
    if (shipment.orderId) {
      await prisma.order.update({
        where: { id: shipment.orderId },
        data: { dossierId: dossier.id },
      })
    }

    revalidatePath("/admin/amen/dossiers")
    revalidatePath("/admin/trading/expeditions")
    return { success: true, dossier }
  } catch (error: any) {
    console.error("Error creating Amen dossier from shipment:", error)
    return { error: error.message || "Erreur lors de la création du dossier Amen" }
  }
}

export async function createAmenDossierFromWorkflow(workflowId: string) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: {
        sale: {
          include: {
            client: true,
            vehicle: true,
            product: true,
          },
        },
      },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(user.id, "amen:dossiers:create")

    if (workflow.currentStep !== "LOGISTICS_STARTED") {
      return { error: "Le workflow doit être à l'étape LOGISTICS_STARTED" }
    }

    // Créer le dossier Amen Global
    const dossier = await prisma.dossier.create({
      data: {
        businessUnit: BusinessUnit.AMEN,
        status: DossierStatus.TRANSPORT,
        userId: workflow.sale.clientId,
        vehicleId: workflow.sale.vehicleId ?? undefined,
        notes: `Créé depuis le workflow de la vente ${workflow.sale.saleNumber}`,
        transitData: {
          workflowId: workflowId,
          saleId: workflow.saleId,
          incoterm: workflow.incoterm,
          portArrivalDate: workflow.portArrivalDate,
          customsClearanceDate: workflow.customsClearanceDate,
          homologationDate: workflow.homologationDate,
        },
      },
    })

    // Lier la vente au dossier
    await prisma.sale.update({
      where: { id: workflow.saleId },
      data: { dossierId: dossier.id },
    })

    // Mettre à jour le workflow
    await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: {
        logisticsStartDate: new Date(),
      },
    })

    revalidatePath("/admin/amen/dossiers")
    revalidatePath(`/admin/trading/ventes/${workflow.saleId}`)
    return { success: true, dossier }
  } catch (error: any) {
    console.error("Error creating Amen dossier from workflow:", error)
    return { error: error.message || "Erreur lors de la création du dossier Amen" }
  }
}

/**
 * Notifier l'équipe Amen d'une vente Trading
 */
export async function notifyAmenTeam(saleId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:ventes:read")

    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        client: true,
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            price: true,
          }
        },
        workflow: true,
      }
    })

    if (!sale) {
      return { error: "Vente introuvable" }
    }

    const config = await getEmailConfig(BusinessUnit.AMEN)
    const subject = `Notification Trading → Amen - Vente ${sale.saleNumber}`
    const vehicleInfo = sale.vehicle 
      ? `${sale.vehicle.brand} ${sale.vehicle.model} ${sale.vehicle.year}` 
      : "Non spécifié"

    const html = `
      <h2>Notification depuis Trading</h2>
      <p><strong>Vente:</strong> ${sale.saleNumber}</p>
      <p><strong>Client:</strong> ${sale.client.name || sale.client.email}</p>
      <p><strong>Email client:</strong> ${sale.client.email}</p>
      <p><strong>Véhicule:</strong> ${vehicleInfo}</p>
      <p><strong>Montant:</strong> ${sale.amount} ${sale.currency}</p>
      <p><strong>Type:</strong> ${sale.saleType}</p>
      ${sale.workflow ? `<p><strong>Étape workflow:</strong> ${sale.workflow.currentStep}</p>` : ''}
      ${sale.notes ? `<p><strong>Notes:</strong><br>${sale.notes.replace(/\n/g, '<br>')}</p>` : ''}
      <p><a href="${process.env.NEXT_PUBLIC_AMEN_URL || 'http://localhost:3000'}/admin/amen/dossiers">Voir les dossiers Amen</a></p>
    `

    await sendEmail(
      config,
      config.from.email, // Envoyer à l'équipe Amen
      subject,
      html,
      "Équipe Amen"
    )

    return { success: true, message: "Notification envoyée à l'équipe Amen" }
  } catch (error: any) {
    console.error("Error notifying Amen team:", error)
    return { error: error.message || "Erreur lors de l'envoi de la notification" }
  }
}

/**
 * Créer un dossier Amen depuis une vente Trading (simplifié)
 */
export async function createAmenDossierFromSale(saleId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "amen:dossiers:create")

    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        client: true,
        vehicle: true,
        workflow: true,
      }
    })

    if (!sale) {
      return { error: "Vente introuvable" }
    }

    // Vérifier si un dossier existe déjà
    const existingDossier = await prisma.dossier.findFirst({
      where: {
        businessUnit: BusinessUnit.AMEN,
        sales: {
          some: {
            id: saleId
          }
        }
      }
    })

    if (existingDossier) {
      return { error: "Un dossier Amen existe déjà pour cette vente", dossier: existingDossier }
    }

    // Créer le dossier Amen
    const dossier = await prisma.dossier.create({
      data: {
        businessUnit: BusinessUnit.AMEN,
        status: DossierStatus.NOUVEAU,
        userId: sale.clientId,
        vehicleId: sale.vehicleId ?? undefined,
        notes: `Créé depuis la vente Trading ${sale.saleNumber}`,
        transitData: sale.workflow ? {
          workflowId: sale.workflow.id,
          saleId: sale.id,
          incoterm: sale.workflow.incoterm,
        } : undefined,
      },
    })

    // Lier la vente au dossier
    await prisma.sale.update({
      where: { id: saleId },
      data: { dossierId: dossier.id },
    })

    // Envoyer notification
    await notifyAmenTeam(saleId)

    revalidatePath("/admin/amen/dossiers")
    revalidatePath(`/admin/trading/ventes/${saleId}`)
    return { success: true, dossier, message: "Dossier Amen créé et notification envoyée" }
  } catch (error: any) {
    console.error("Error creating Amen dossier from sale:", error)
    return { error: error.message || "Erreur lors de la création du dossier Amen" }
  }
}