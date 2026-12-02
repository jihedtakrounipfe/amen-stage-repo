"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import type { TritonisShopOrderStatus } from "@prisma/client"

function revalidateOrders() {
  revalidatePath("/admin/tritonis-shop")
  revalidatePath("/admin/tritonis-shop/commandes")
  revalidatePath("/tritonis-shop/compte")
  revalidatePath("/tritonis-shop/suivi")
}

const STATUS_MESSAGES: Partial<Record<TritonisShopOrderStatus, string>> = {
  CONFIRMED: "Commande confirmée. Préparation en cours.",
  PROCESSING: "Colis en préparation dans notre entrepôt.",
  SHIPPED: "Colis remis au transporteur.",
  IN_TRANSIT: "Colis en transit vers le destinataire.",
  DELIVERED: "Colis livré.",
  CANCELLED: "Commande annulée. Stock réintégré si applicable.",
}

export async function listTritonisShopAdminOrders() {
  await requirePermission("trading:shop:read")
  return prisma.tritonisShopOrder.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      shipment: true,
      customer: { select: { id: true, email: true, name: true } },
    },
    take: 200,
  })
}

export async function getTritonisShopAdminOrder(id: string) {
  await requirePermission("trading:shop:read")
  return prisma.tritonisShopOrder.findUnique({
    where: { id },
    include: {
      items: true,
      shipment: { include: { events: { orderBy: { createdAt: "asc" } } } },
      customer: { select: { id: true, email: true, name: true, phone: true } },
    },
  })
}

export async function updateTritonisShopOrderStatus(formData: FormData) {
  await requirePermission("trading:shop:update")
  const id = String(formData.get("id") || "").trim()
  const status = String(formData.get("status") || "") as TritonisShopOrderStatus
  const message = String(formData.get("message") || "").trim()
  const allowed: TritonisShopOrderStatus[] = [
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "IN_TRANSIT",
    "DELIVERED",
    "CANCELLED",
  ]
  if (!id || !allowed.includes(status)) return { ok: false as const, error: "Statut invalide." }

  const order = await prisma.tritonisShopOrder.findUnique({
    where: { id },
    include: { shipment: true, items: true },
  })
  if (!order) return { ok: false as const, error: "Commande introuvable." }

  await prisma.$transaction(async (tx) => {
    if (status === "CANCELLED" && order.status !== "CANCELLED") {
      for (const item of order.items) {
        await tx.tritonisShopProduct.update({
          where: { id: item.productId },
          data: { stockQty: { increment: item.quantity } },
        })
      }
    }

    await tx.tritonisShopOrder.update({
      where: { id },
      data: {
        status,
        paymentStatus: status === "DELIVERED" && order.paymentMethod === "COD" ? "PAID" : order.paymentStatus,
      },
    })

    if (order.shipment) {
      await tx.tritonisShopShipmentEvent.create({
        data: {
          shipmentId: order.shipment.id,
          status,
          message: message || STATUS_MESSAGES[status] || `Statut : ${status}`,
        },
      })
    }
  })

  revalidateOrders()
  revalidatePath(`/admin/tritonis-shop/commandes/${id}`)
  return { ok: true as const }
}

export async function markTritonisShopOrderPaid(orderId: string) {
  await requirePermission("trading:shop:update")
  await prisma.tritonisShopOrder.update({
    where: { id: orderId },
    data: { paymentStatus: "PAID" },
  })
  revalidateOrders()
  revalidatePath(`/admin/tritonis-shop/commandes/${orderId}`)
  return { ok: true as const }
}
