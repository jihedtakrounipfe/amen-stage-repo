import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, SaleType } from "@prisma/client"
import { TrendingUp, DollarSign, ShoppingCart, Package } from "lucide-react"

export default async function AnalyticsPage() {
  await requirePermission("trading:analytics:read")

  const [
    totalSales,
    directSales,
    triangularSales,
    totalRevenue,
    totalOrders,
    totalProducts,
    totalStrategies,
    activeStrategies,
  ] = await Promise.all([
    prisma.sale.count({ where: { businessUnit: BusinessUnit.TRADING } }),
    prisma.sale.count({
      where: { businessUnit: BusinessUnit.TRADING, saleType: SaleType.DIRECTE },
    }),
    prisma.sale.count({
      where: { businessUnit: BusinessUnit.TRADING, saleType: SaleType.TRIANGULAIRE },
    }),
    prisma.sale.aggregate({
      where: { businessUnit: BusinessUnit.TRADING },
      _sum: { amount: true },
    }),
    prisma.order.count({ where: { businessUnit: BusinessUnit.TRADING } }),
    prisma.product.count({ where: { businessUnit: BusinessUnit.TRADING } }),
    prisma.tradingStrategy.count({ where: { businessUnit: BusinessUnit.TRADING } }),
    prisma.tradingStrategy.count({
      where: { businessUnit: BusinessUnit.TRADING, isActive: true },
    }),
  ])

  const revenue = totalRevenue._sum.amount || 0

  const recentSales = await prisma.sale.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    orderBy: { saleDate: "desc" },
    take: 10,
    include: {
      client: { select: { name: true, email: true } },
    },
  })

  const stats = [
    {
      label: "Chiffre d'affaires total",
      value: `${revenue.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`,
      icon: DollarSign,
      color: "green",
    },
    {
      label: "Total ventes",
      value: totalSales,
      icon: TrendingUp,
      color: "purple",
    },
    {
      label: "Ventes directes",
      value: directSales,
      icon: ShoppingCart,
      color: "blue",
    },
    {
      label: "Trading triangulaire",
      value: triangularSales,
      icon: Package,
      color: "pink",
    },
    {
      label: "Commandes",
      value: totalOrders,
      icon: ShoppingCart,
      color: "indigo",
    },
    {
      label: "Produits",
      value: totalProducts,
      icon: Package,
      color: "orange",
    },
    {
      label: "Stratégies trading",
      value: totalStrategies,
      icon: TrendingUp,
      color: "purple",
    },
    {
      label: "Stratégies actives",
      value: activeStrategies,
      icon: TrendingUp,
      color: "green",
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Analytics & Reporting
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Vue d&apos;ensemble de la performance et métriques de trading
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          const colorClasses = {
            green: {
              icon: "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-300",
              border: "border-green-100 dark:border-green-800",
            },
            purple: {
              icon: "bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] text-[#3E4E6F] dark:text-[#5A6A8F]",
              border: "border-[rgba(46,58,95,0.2)] dark:border-[rgba(62,78,111,0.3)]",
            },
            blue: {
              icon: "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300",
              border: "border-blue-100 dark:border-blue-800",
            },
            pink: {
              icon: "bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-300",
              border: "border-pink-100 dark:border-pink-800",
            },
            indigo: {
              icon: "bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] text-[#3E4E6F] dark:text-[#5A6A8F]",
              border: "border-[rgba(46,58,95,0.2)] dark:border-[rgba(62,78,111,0.3)]",
            },
            orange: {
              icon: "bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-300",
              border: "border-orange-100 dark:border-orange-800",
            },
          }
          const colors = colorClasses[stat.color as keyof typeof colorClasses]

          return (
            <div
              key={stat.label}
              className={`border ${colors.border} bg-white dark:bg-slate-800 rounded-lg p-6`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{stat.label}</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">{stat.value}</p>
                </div>
                <div className={`rounded-md p-3 ${colors.icon}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Ventes récentes</h2>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {recentSales.map((sale) => (
                <div key={sale.id} className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700 last:border-0 last:pb-0">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {sale.saleNumber}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {sale.client.name || sale.client.email}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sale.amount.toFixed(2)} {sale.currency}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(sale.saleDate).toLocaleDateString("fr-FR")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Répartition des ventes</h2>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-600 dark:text-slate-400">Ventes directes</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {totalSales > 0 ? ((directSales / totalSales) * 100).toFixed(1) : 0}%
                  </span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full"
                    style={{ width: `${totalSales > 0 ? (directSales / totalSales) * 100 : 0}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-600 dark:text-slate-400">Trading triangulaire</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {totalSales > 0 ? ((triangularSales / totalSales) * 100).toFixed(1) : 0}%
                  </span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                  <div
                    className="bg-pink-600 h-2 rounded-full"
                    style={{ width: `${totalSales > 0 ? (triangularSales / totalSales) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

