"use server"

import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, ComplianceType, ComplianceStatus } from "@prisma/client"
import { revalidatePath } from "next/cache"

export async function checkDubaiCompliance(entityType: string, entityId: string, businessUnit: BusinessUnit = BusinessUnit.TRADING) {
  await requirePermission("trading:compliance:read")

  const complianceRecord = await prisma.complianceRecord.findFirst({
    where: {
      businessUnit,
      entityType,
      entityId,
    },
    orderBy: { createdAt: "desc" },
  })

  return complianceRecord
}

export async function createComplianceRecord(data: {
  recordType: ComplianceType
  entityType: string
  entityId: string
  complianceData: Record<string, any>
  documents?: Record<string, any>
  notes?: string
  businessUnit?: BusinessUnit
}) {
  await requirePermission("trading:compliance:create")

  const record = await prisma.complianceRecord.create({
    data: {
      recordType: data.recordType,
      entityType: data.entityType,
      entityId: data.entityId,
      complianceData: data.complianceData,
      documents: data.documents,
      notes: data.notes,
      status: ComplianceStatus.PENDING,
      businessUnit: data.businessUnit ?? BusinessUnit.TRADING,
    },
  })

  revalidatePath("/admin/trading/compliance")
  return { success: true, record }
}

export async function updateComplianceStatus(
  id: string,
  data: {
    status?: ComplianceStatus
    complianceData?: Record<string, any>
    documents?: Record<string, any>
    notes?: string
    reviewedBy?: string
  }
) {
  await requirePermission("trading:compliance:update")

  const updateData: any = {
    ...(data.status !== undefined && { status: data.status }),
    ...(data.complianceData !== undefined && { complianceData: data.complianceData }),
    ...(data.documents !== undefined && { documents: data.documents }),
    ...(data.notes !== undefined && { notes: data.notes }),
  }

  if (data.reviewedBy) {
    updateData.reviewedBy = data.reviewedBy
    updateData.reviewedAt = new Date()
  }

  const record = await prisma.complianceRecord.update({
    where: { id },
    data: updateData,
  })

  revalidatePath("/admin/trading/compliance")
  revalidatePath(`/admin/trading/compliance/${id}`)
  return { success: true, record }
}

export async function generateComplianceReport(businessUnit: BusinessUnit = BusinessUnit.TRADING, period?: { start: Date; end: Date }) {
  await requirePermission("trading:compliance:read")

  const where: any = { businessUnit }
  if (period) {
    where.createdAt = {
      gte: period.start,
      lte: period.end,
    }
  }

  const records = await prisma.complianceRecord.findMany({
    where,
    orderBy: { createdAt: "desc" },
  })

  const stats = {
    total: records.length,
    pending: records.filter((r) => r.status === ComplianceStatus.PENDING).length,
    compliant: records.filter((r) => r.status === ComplianceStatus.COMPLIANT).length,
    nonCompliant: records.filter((r) => r.status === ComplianceStatus.NON_COMPLIANT).length,
    underReview: records.filter((r) => r.status === ComplianceStatus.UNDER_REVIEW).length,
    byType: records.reduce((acc, r) => {
      acc[r.recordType] = (acc[r.recordType] || 0) + 1
      return acc
    }, {} as Record<string, number>),
  }

  return {
    records,
    stats,
  }
}

export async function deleteComplianceRecord(id: string) {
  await requirePermission("trading:compliance:delete")

  await prisma.complianceRecord.delete({
    where: { id },
  })

  revalidatePath("/admin/trading/compliance")
  return { success: true }
}


