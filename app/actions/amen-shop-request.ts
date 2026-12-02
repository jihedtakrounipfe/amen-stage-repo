"use server"

import { BusinessUnit } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"

export type AmenShopRequestChannel = "wholesale" | "retail"

function readOrderType(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null
  const value = (metadata as { orderType?: string }).orderType
  return value?.trim() || null
}

export async function listAmenShopRequests(channel?: AmenShopRequestChannel) {
  await requirePermission("amen:gros:read")
  const rows = await prisma.quoteRequest.findMany({
    where: {
      businessUnit: BusinessUnit.AMEN,
      source: "amen_shop",
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  })

  if (!channel) return rows

  if (channel === "retail") {
    return rows.filter((row) => readOrderType(row.metadata) === "retail")
  }

  return rows.filter((row) => readOrderType(row.metadata) !== "retail")
}
