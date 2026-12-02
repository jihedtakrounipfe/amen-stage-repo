"use server"

import { BusinessUnit } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getAmenShopCustomerSession } from "@/lib/amen-shop-customer"

export async function listMyAmenShopRequests() {
  const session = await getAmenShopCustomerSession()
  if (!session) return []
  return prisma.quoteRequest.findMany({
    where: {
      businessUnit: BusinessUnit.AMEN,
      source: "amen_shop",
      OR: [{ amenShopCustomerId: session.id }, { email: session.email }],
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  })
}

export async function listMyAmenShopNotifications() {
  const session = await getAmenShopCustomerSession()
  if (!session) return []
  return prisma.amenShopNotification.findMany({
    where: { customerId: session.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  })
}

export async function countUnreadAmenShopNotifications() {
  const session = await getAmenShopCustomerSession()
  if (!session) return 0
  return prisma.amenShopNotification.count({
    where: { customerId: session.id, readAt: null },
  })
}

export async function markAmenShopNotificationsRead() {
  const session = await getAmenShopCustomerSession()
  if (!session) return { ok: false as const }
  await prisma.amenShopNotification.updateMany({
    where: { customerId: session.id, readAt: null },
    data: { readAt: new Date() },
  })
  return { ok: true as const }
}
