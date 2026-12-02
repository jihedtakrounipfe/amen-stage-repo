"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import type { TritonisShopIssueStatus } from "@prisma/client"

function revalidateIssues() {
  revalidatePath("/admin/tritonis-shop")
  revalidatePath("/admin/tritonis-shop/signalements")
}

export async function listTritonisShopAdminIssues() {
  await requirePermission("trading:shop:read")
  return prisma.tritonisShopIssue.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  })
}

export async function updateTritonisShopIssueStatus(formData: FormData) {
  await requirePermission("trading:shop:update")
  const id = String(formData.get("id") || "").trim()
  const status = String(formData.get("status") || "") as TritonisShopIssueStatus
  const adminNote = String(formData.get("adminNote") || "").trim() || null
  const allowed: TritonisShopIssueStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED"]
  if (!id || !allowed.includes(status)) return { ok: false as const, error: "Statut invalide." }

  await prisma.tritonisShopIssue.update({
    where: { id },
    data: { status, ...(adminNote !== null ? { adminNote } : {}) },
  })
  revalidateIssues()
  return { ok: true as const }
}
