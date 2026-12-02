"use server"

import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, ProductType, ProductStatus } from "@prisma/client"
import { revalidatePath } from "next/cache"

export async function createProduct(data: {
  name: string
  description?: { fr?: string; en?: string; ar?: string }
  category?: string
  type: ProductType
  price: number
  currency?: string
  quantity?: number
  status?: ProductStatus
  metadata?: Record<string, any>
  businessUnit?: BusinessUnit
}) {
  await requirePermission("trading:products:create")

  const product = await prisma.product.create({
    data: {
      name: data.name,
      description: data.description ? data.description : undefined,
      category: data.category,
      type: data.type,
      price: data.price,
      currency: data.currency ?? "USD",
      quantity: data.quantity,
      status: data.status ?? ProductStatus.ACTIVE,
      metadata: data.metadata ? data.metadata : undefined,
      businessUnit: data.businessUnit ?? BusinessUnit.TRADING,
    },
  })

  revalidatePath("/admin/trading/products")
  return { success: true, product }
}

export async function updateProduct(
  id: string,
  data: {
    name?: string
    description?: { fr?: string; en?: string; ar?: string }
    category?: string
    type?: ProductType
    price?: number
    currency?: string
    quantity?: number
    status?: ProductStatus
    metadata?: Record<string, any>
  }
) {
  await requirePermission("trading:products:update")

  const product = await prisma.product.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.type !== undefined && { type: data.type }),
      ...(data.price !== undefined && { price: data.price }),
      ...(data.currency !== undefined && { currency: data.currency }),
      ...(data.quantity !== undefined && { quantity: data.quantity }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.metadata !== undefined && { metadata: data.metadata }),
    },
  })

  revalidatePath("/admin/trading/products")
  revalidatePath(`/admin/trading/products/${id}`)
  return { success: true, product }
}

export async function deleteProduct(id: string) {
  await requirePermission("trading:products:delete")

  await prisma.product.delete({
    where: { id },
  })

  revalidatePath("/admin/trading/products")
  return { success: true }
}

export async function getProductsByCategory(category: string, businessUnit: BusinessUnit = BusinessUnit.TRADING) {
  await requirePermission("trading:products:read")

  return prisma.product.findMany({
    where: {
      businessUnit,
      category,
    },
    orderBy: { createdAt: "desc" },
  })
}


