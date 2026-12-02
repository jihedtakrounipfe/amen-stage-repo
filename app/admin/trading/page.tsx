import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { 
  TrendingUp, 
  Receipt, 
  ShoppingCart, 
  Handshake, 
  FileText, 
  DollarSign,
  Package,
  ArrowRight,
  Activity,
  Calendar,
  Bell,
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard
} from "lucide-react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { SalesChart } from "./_components/SalesChart"
import { RevenueChart } from "./_components/RevenueChart"
import { NetProfitChart } from "./_components/NetProfitChart"
import { YearFilter } from "./_components/YearFilter"
import { Suspense } from "react"

import { getCompanyName } from "@/lib/brand"

const TRADING_COMPANY_NAME = getCompanyName("trading")

interface ChartData {
  date: string
  ventes: number
  revenus: number
  depenses: number
  gainsNets: number
}

interface TradingAdminDashboardProps {
  searchParams: Promise<{ year?: string }>
}

export default async function TradingAdminDashboard({ searchParams }: TradingAdminDashboardProps) {
  const user = await getSessionUser()
  const permissionKeys = await getUserPermissionKeys(user.id)
  const hasTradingPermission = permissionKeys.some(key => key.startsWith("trading:"))
  
  if (!hasTradingPermission) {
    redirect("/unauthorized")
  }

  // Récupérer le paramètre année (année actuelle par défaut)
  const params = await searchParams
  const currentYear = new Date().getFullYear()
  const selectedYear = params.year ? parseInt(params.year) : currentYear

  // Récupérer les années disponibles (basées sur les dates des ventes)
  const salesWithDates = await prisma.sale.findMany({
    where: { businessUnit: "TRADING" },
    select: { saleDate: true },
  })

  const availableYears = Array.from(
    new Set(salesWithDates.map(s => new Date(s.saleDate).getFullYear()))
  ).sort((a, b) => b - a) // Tri décroissant

  // Si l'année actuelle n'est pas dans la liste, l'ajouter
  if (!availableYears.includes(currentYear)) {
    availableYears.unshift(currentYear)
  }

  // Dates de début et fin de l'année sélectionnée
  const yearStart = new Date(selectedYear, 0, 1)
  const yearEnd = new Date(selectedYear, 11, 31, 23, 59, 59, 999)

  // Récupérer les statistiques principales filtrées par année
  const [
    totalSales,
    totalRevenue,
    pendingInvoices,
    totalExpenses,
    recentExpenses,
    salesForYear,
    expensesForYear
  ] = await Promise.all([
    prisma.sale.count({ 
      where: { 
        businessUnit: "TRADING",
        saleDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
    prisma.sale.aggregate({
      where: { 
        businessUnit: "TRADING",
        saleDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      _sum: { amount: true },
    }),
    prisma.invoice.count({ 
      where: { 
        businessUnit: "TRADING",
        status: { not: "PAID" },
        issueDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
    // Dépenses totales de l'année pour calculer les gains nets
    prisma.expense.aggregate({
      where: {
        businessUnit: "TRADING",
        expenseDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      _sum: { amount: true },
    }),
    prisma.expense.findMany({
      where: { 
        businessUnit: "TRADING",
        expenseDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        supplier: { select: { name: true } },
      },
    }),
    // Ventes de l'année pour le graphique (par mois)
    prisma.sale.findMany({
      where: {
        businessUnit: "TRADING",
        saleDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      select: {
        saleDate: true,
        amount: true,
      },
      orderBy: { saleDate: "asc" },
    }),
    // Dépenses de l'année
    prisma.expense.findMany({
      where: {
        businessUnit: "TRADING",
        expenseDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      select: {
        expenseDate: true,
        amount: true,
      },
      orderBy: { expenseDate: "asc" },
    }),
  ])

  // Récupérer les notifications récentes
  const notifications = await prisma.notificationLog.findMany({
    where: {
      status: "SENT",
      createdAt: {
        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 derniers jours
      },
    },
    select: {
      id: true,
      createdAt: true,
      readAt: true,
      trigger: true,
      metadata: true,
      workflow: {
        select: {
          sale: {
            select: {
              saleNumber: true,
              client: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  })

  const revenue = totalRevenue._sum.amount || 0
  const expenses = totalExpenses._sum.amount || 0
  const netProfit = revenue - expenses

  // Préparer les données pour les graphiques (par mois de l'année)
  const chartData: ChartData[] = []
  const months = [
    "Jan", "Fév", "Mar", "Avr", "Mai", "Jun",
    "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"
  ]

  for (let month = 0; month < 12; month++) {
    const monthStart = new Date(selectedYear, month, 1)
    const monthEnd = new Date(selectedYear, month + 1, 0, 23, 59, 59, 999)
    
    const salesForMonth = salesForYear.filter(s => {
      const saleDate = new Date(s.saleDate)
      return saleDate >= monthStart && saleDate <= monthEnd
    })
    
    const expensesForMonth = expensesForYear.filter(e => {
      const expenseDate = new Date(e.expenseDate)
      return expenseDate >= monthStart && expenseDate <= monthEnd
    })
    
    const revenus = salesForMonth.reduce((sum, s) => sum + (s.amount || 0), 0)
    const depenses = expensesForMonth.reduce((sum, e) => sum + (e.amount || 0), 0)
    const gainsNets = revenus - depenses
    
    chartData.push({
      date: months[month],
      ventes: salesForMonth.length,
      revenus,
      depenses,
      gainsNets,
    })
  }

  const stats = [
    {
      label: "Chiffre d'affaires",
      value: `${(revenue / 1000).toFixed(0)}K USD`,
      icon: DollarSign,
      color: "text-green-600 dark:text-green-400",
      bgColor: "bg-green-50 dark:bg-green-900/20",
      href: "/admin/trading/ventes",
    },
    {
      label: "Ventes",
      value: totalSales.toString(),
      icon: ShoppingCart,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-900/20",
      href: "/admin/trading/ventes",
    },
    {
      label: "Factures en attente",
      value: pendingInvoices.toString(),
      icon: Receipt,
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-900/20",
      href: "/admin/trading/facturation/factures",
    },
    {
      label: "Gains nets",
      value: netProfit >= 0 
        ? `+${netProfit.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} USD`
        : `${netProfit.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} USD`,
      icon: TrendingUp,
      color: netProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400",
      bgColor: netProfit >= 0 ? "bg-green-50 dark:bg-green-900/20" : "bg-red-50 dark:bg-red-900/20",
      href: "/admin/trading/depenses",
    },
  ]

  const quickActions = [
    {
      label: "Nouvelle vente",
      href: "/admin/trading/ventes/new",
      icon: ShoppingCart,
      color: "from-blue-500 to-blue-600",
    },
    {
      label: "Nouveau devis",
      href: "/admin/trading/facturation/devis/new",
      icon: FileText,
      color: "from-purple-500 to-purple-600",
    },
    {
      label: "Nouvelle dépense",
      href: "/admin/trading/depenses/new",
      icon: Receipt,
      color: "from-amber-500 to-amber-600",
    },
    {
      label: "Ajouter un partenaire",
      href: "/admin/trading/partenaires/new",
      icon: Handshake,
      color: "from-green-500 to-green-600",
    },
  ]

  // Formater les notifications
  const formattedNotifications = notifications.map(notif => {
    const isRead = !!notif.readAt
    const saleNumber = notif.workflow?.sale?.saleNumber || "N/A"
    const clientName = notif.workflow?.sale?.client?.name || "Client"
    
    let message = ""
    let type: "success" | "warning" | "info" | "error" = "info"
    
    switch (notif.trigger) {
      case "STEP_COMPLETED":
        message = `Étape complétée pour la vente ${saleNumber}`
        type = "success"
        break
      case "STEP_OVERDUE":
        message = `Retard détecté pour la vente ${saleNumber}`
        type = "warning"
        break
      case "STEP_BLOCKED":
        message = `Étape bloquée pour la vente ${saleNumber}`
        type = "error"
        break
      case "STEP_STARTED":
        message = `Étape démarrée pour la vente ${saleNumber}`
        type = "info"
        break
      default:
        message = `Mise à jour pour la vente ${saleNumber}`
        type = "info"
    }
    
    return {
      id: notif.id,
      message,
      type,
      time: new Date(notif.createdAt).toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
      read: isRead,
    }
  })

  const unreadCount = formattedNotifications.filter(n => !n.read).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Bienvenue, {user.name || user.email}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Suspense fallback={<div className="w-[120px] h-10 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />}>
            <YearFilter currentYear={currentYear} availableYears={availableYears} />
          </Suspense>
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Calendar className="h-4 w-4" />
            <span>{new Date().toLocaleDateString("fr-FR", { 
              weekday: "long", 
              year: "numeric", 
              month: "long", 
              day: "numeric" 
            })}</span>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Link key={stat.label} href={stat.href}>
              <Card className="hover:shadow-lg transition-all duration-200 cursor-pointer border-slate-200 dark:border-slate-700">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                        {stat.label}
                      </p>
                      <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {stat.value}
                      </p>
                    </div>
                    <div className={`${stat.bgColor} p-3 rounded-lg`}>
                      <Icon className={`h-6 w-6 ${stat.color}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Graphiques */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Graphique des ventes */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Ventes {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SalesChart data={chartData} />
          </CardContent>
        </Card>

        {/* Graphique des revenus */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Revenus {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={chartData} />
          </CardContent>
        </Card>

        {/* Graphique des gains nets */}
        <Card className="border-slate-200 dark:border-slate-700 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Gains nets {selectedYear} (Revenus - Dépenses)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <NetProfitChart data={chartData} />
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions & Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Actions rapides
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {quickActions.map((action) => {
                const Icon = action.icon
                return (
                  <Link
                    key={action.label}
                    href={action.href}
                    className="group relative overflow-hidden rounded-lg bg-gradient-to-br p-4 text-white shadow-md transition-all duration-200 hover:shadow-xl hover:scale-[1.02]"
                  >
                    <div className={`bg-gradient-to-br ${action.color} absolute inset-0`} />
                    <div className="relative flex items-center gap-3">
                      <div className="rounded-lg bg-white/20 p-2 backdrop-blur-sm">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-medium">{action.label}</span>
                      <ArrowRight className="ml-auto h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notifications
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="ml-2">
                    {unreadCount}
                  </Badge>
                )}
              </CardTitle>
              <Link
                href="/admin/notifications"
                className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Voir tout
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {formattedNotifications.length > 0 ? (
              <div className="space-y-3">
                {formattedNotifications.map((notification) => {
                  const iconMap = {
                    success: CheckCircle2,
                    warning: AlertCircle,
                    error: AlertCircle,
                    info: Clock,
                  }
                  const colorMap = {
                    success: "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20",
                    warning: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20",
                    error: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20",
                    info: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20",
                  }
                  const Icon = iconMap[notification.type]
                  const colors = colorMap[notification.type]
                  
                  return (
                    <div
                      key={notification.id}
                      className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                        notification.read 
                          ? "border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50" 
                          : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                      }`}
                    >
                      <div className={`${colors} p-2 rounded-lg flex-shrink-0`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm ${notification.read ? "text-slate-600 dark:text-slate-400" : "font-medium text-slate-900 dark:text-slate-100"}`}>
                          {notification.message}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {notification.time}
                        </p>
                      </div>
                      {!notification.read && (
                        <div className="h-2 w-2 rounded-full bg-blue-600 flex-shrink-0 mt-2" />
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Bell className="h-12 w-12 mx-auto mb-3 text-slate-400 dark:text-slate-500" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Aucune notification récente
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Expenses */}
      <Card className="border-slate-200 dark:border-slate-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Dépenses récentes
            </CardTitle>
            <Link
              href="/admin/trading/depenses"
              className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Voir tout
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {recentExpenses.length > 0 ? (
            <div className="space-y-3">
              {recentExpenses.map((expense) => (
                <Link
                  key={expense.id}
                  href={`/admin/trading/depenses/${expense.id}`}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 p-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {expense.number}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {expense.supplier?.name || "Aucun fournisseur"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {expense.amount.toFixed(2)} {expense.currency}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(expense.expenseDate).toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-center py-8 text-sm text-slate-500 dark:text-slate-400">
              Aucune dépense récente
            </p>
          )}
        </CardContent>
      </Card>

      {/* Navigation rapide */}
      <Card className="border-slate-200 dark:border-slate-700">
        <CardHeader>
          <CardTitle>Navigation rapide</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Véhicules", href: "/admin/trading/vehicles", icon: Package },
              { label: "Facturation", href: "/admin/trading/facturation", icon: Receipt },
              { label: "Drive", href: "/admin/trading/drive", icon: FileText },
              { label: "Dépenses", href: "/admin/trading/depenses", icon: CreditCard },
            ].map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-4 transition-all hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Icon className="h-5 w-5 text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-100" />
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {link.label}
                  </span>
                  <ArrowRight className="ml-auto h-4 w-4 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
