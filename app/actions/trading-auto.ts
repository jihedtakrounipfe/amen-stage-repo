"use server"

import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, TradingStrategyType } from "@prisma/client"
import { revalidatePath } from "next/cache"

export async function createTradingStrategy(data: {
  name: string
  type: TradingStrategyType
  rules: Record<string, any>
  isActive?: boolean
  autoExecute?: boolean
  businessUnit?: BusinessUnit
}) {
  await requirePermission("trading:trading_auto:create")

  const strategy = await prisma.tradingStrategy.create({
    data: {
      name: data.name,
      type: data.type,
      rules: data.rules,
      isActive: data.isActive ?? false,
      autoExecute: data.autoExecute ?? false,
      businessUnit: data.businessUnit ?? BusinessUnit.TRADING,
    },
  })

  revalidatePath("/admin/trading/trading-auto")
  return { success: true, strategy }
}

export async function updateTradingStrategy(
  id: string,
  data: {
    name?: string
    type?: TradingStrategyType
    rules?: Record<string, any>
    isActive?: boolean
    autoExecute?: boolean
    performanceMetrics?: Record<string, any>
  }
) {
  await requirePermission("trading:trading_auto:update")

  const strategy = await prisma.tradingStrategy.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.type !== undefined && { type: data.type }),
      ...(data.rules !== undefined && { rules: data.rules }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.autoExecute !== undefined && { autoExecute: data.autoExecute }),
      ...(data.performanceMetrics !== undefined && { performanceMetrics: data.performanceMetrics }),
    },
  })

  revalidatePath("/admin/trading/trading-auto")
  revalidatePath(`/admin/trading/trading-auto/${id}`)
  return { success: true, strategy }
}

export async function deleteTradingStrategy(id: string) {
  await requirePermission("trading:trading_auto:delete")

  await prisma.tradingStrategy.delete({
    where: { id },
  })

  revalidatePath("/admin/trading/trading-auto")
  return { success: true }
}

export async function executeTradingStrategy(id: string) {
  await requirePermission("trading:trading_auto:update")

  const strategy = await prisma.tradingStrategy.findUnique({
    where: { id },
  })

  if (!strategy || !strategy.isActive) {
    return { success: false, error: "Strategy not found or not active" }
  }

  // TODO: Implémenter la logique d'exécution de la stratégie
  // Pour l'instant, on met juste à jour les métriques
  const performanceMetrics = {
    lastExecuted: new Date().toISOString(),
    executionCount: ((strategy.performanceMetrics as any)?.executionCount || 0) + 1,
  }

  await prisma.tradingStrategy.update({
    where: { id },
    data: {
      performanceMetrics,
    },
  })

  revalidatePath("/admin/trading/trading-auto")
  return { success: true, performanceMetrics }
}

export async function getTradingPerformance(businessUnit: BusinessUnit = BusinessUnit.TRADING) {
  await requirePermission("trading:trading_auto:read")

  const strategies = await prisma.tradingStrategy.findMany({
    where: { businessUnit },
    orderBy: { createdAt: "desc" },
  })

  const activeStrategies = strategies.filter((s) => s.isActive)
  const totalExecutions = strategies.reduce((sum, s) => {
    const metrics = s.performanceMetrics as any
    return sum + (metrics?.executionCount || 0)
  }, 0)

  return {
    totalStrategies: strategies.length,
    activeStrategies: activeStrategies.length,
    totalExecutions,
    strategies,
  }
}


