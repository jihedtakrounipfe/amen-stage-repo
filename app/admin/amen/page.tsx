import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { 
  TrendingUp, 
  Receipt, 
  FolderOpen, 
  FileText, 
  DollarSign,
  ArrowRight,
  Activity,
  Calendar,
  Bell,
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Newspaper
} from "lucide-react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DossiersChart } from "./_components/DossiersChart"
import { FacturesChart } from "./_components/FacturesChart"
import { ProfitChart } from "./_components/ProfitChart"
import { YearFilter } from "./_components/YearFilter"
import { Suspense } from "react"
import { BusinessUnit, DossierStep, RegimeType, RiskLevel, InvoiceStatus, ExpenseStatus } from "@prisma/client"

interface ChartData {
  date: string
  dossiers: number
  factures: number
  depenses: number
  gainsNets: number
}

interface AmenAdminDashboardProps {
  searchParams: Promise<{ year?: string }>
}

export default async function AmenAdminDashboard({ searchParams }: AmenAdminDashboardProps) {
  const user = await getSessionUser()
  const permissionKeys = await getUserPermissionKeys(user.id)
  const hasAmenPermission = permissionKeys.some(key => key.startsWith("amen:"))
  
  if (!hasAmenPermission) {
    redirect("/unauthorized")
  }

  // Récupérer le paramètre année (année actuelle par défaut)
  const params = await searchParams
  const currentYear = new Date().getFullYear()
  const selectedYear = params.year ? parseInt(params.year) : currentYear

  // Récupérer les années disponibles (basées sur les dates des factures et dossiers)
  const invoicesWithDates = await prisma.invoice.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    select: { issueDate: true },
  })

  const dossiersWithDates = await prisma.dossier.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    select: { createdAt: true },
  })

  const allDates = [
    ...invoicesWithDates.map(i => new Date(i.issueDate).getFullYear()),
    ...dossiersWithDates.map(d => new Date(d.createdAt).getFullYear()),
  ]

  const availableYears = Array.from(
    new Set(allDates)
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
    totalDossiers,
    dossiersByStep,
    totalInvoices,
    totalRevenue,
    pendingInvoices,
    totalExpenses,
    recentExpenses,
    dossiersForYear,
    invoicesForYear,
    expensesForYear,
    dossiersBloques,
    dossiersRisque
  ] = await Promise.all([
    prisma.dossier.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        createdAt: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
    // Dossiers par étape
    Promise.all([
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.CONSEIL, createdAt: { gte: yearStart, lte: yearEnd } } }),
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.SOURCING, createdAt: { gte: yearStart, lte: yearEnd } } }),
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.TRANSFERT, createdAt: { gte: yearStart, lte: yearEnd } } }),
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.TRANSIT, createdAt: { gte: yearStart, lte: yearEnd } } }),
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.HOMOLOGATION, createdAt: { gte: yearStart, lte: yearEnd } } }),
      prisma.dossier.count({ where: { businessUnit: BusinessUnit.AMEN, currentStep: DossierStep.LIVRAISON, createdAt: { gte: yearStart, lte: yearEnd } } }),
    ]),
    prisma.invoice.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        issueDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
    prisma.invoice.aggregate({
      where: { 
        businessUnit: BusinessUnit.AMEN,
        issueDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      _sum: { totalAmount: true },
    }),
    prisma.invoice.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        status: { not: InvoiceStatus.PAID },
        issueDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
    // Dépenses totales de l'année pour calculer les gains nets
    prisma.expense.aggregate({
      where: {
        businessUnit: BusinessUnit.AMEN,
        expenseDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      _sum: { amount: true },
    }),
    prisma.expense.findMany({
      where: { 
        businessUnit: BusinessUnit.AMEN,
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
    // Dossiers de l'année pour le graphique (par mois)
    prisma.dossier.findMany({
      where: {
        businessUnit: BusinessUnit.AMEN,
        createdAt: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      select: {
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    // Factures de l'année
    prisma.invoice.findMany({
      where: {
        businessUnit: BusinessUnit.AMEN,
        issueDate: {
          gte: yearStart,
          lte: yearEnd,
        },
      },
      select: {
        issueDate: true,
        totalAmount: true,
      },
      orderBy: { issueDate: "asc" },
    }),
    // Dépenses de l'année
    prisma.expense.findMany({
      where: {
        businessUnit: BusinessUnit.AMEN,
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
    // Dossiers bloqués
    prisma.dossier.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        OR: [
          { riskLevel: RiskLevel.HIGH },
          { currentStep: null }
        ],
        createdAt: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
    // Dossiers à risque
    prisma.dossier.count({ 
      where: { 
        businessUnit: BusinessUnit.AMEN,
        riskLevel: { in: [RiskLevel.MEDIUM, RiskLevel.HIGH] },
        createdAt: {
          gte: yearStart,
          lte: yearEnd,
        },
      } 
    }),
  ])

  const revenue = totalRevenue._sum.totalAmount || 0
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
    
    const dossiersForMonth = dossiersForYear.filter(d => {
      const dossierDate = new Date(d.createdAt)
      return dossierDate >= monthStart && dossierDate <= monthEnd
    })
    
    const invoicesForMonth = invoicesForYear.filter(i => {
      const invoiceDate = new Date(i.issueDate)
      return invoiceDate >= monthStart && invoiceDate <= monthEnd
    })
    
    const expensesForMonth = expensesForYear.filter(e => {
      const expenseDate = new Date(e.expenseDate)
      return expenseDate >= monthStart && expenseDate <= monthEnd
    })
    
    const factures = invoicesForMonth.reduce((sum, i) => sum + (i.totalAmount || 0), 0)
    const depenses = expensesForMonth.reduce((sum, e) => sum + (e.amount || 0), 0)
    const gainsNets = factures - depenses
    
    chartData.push({
      date: months[month],
      dossiers: dossiersForMonth.length,
      factures,
      depenses,
      gainsNets,
    })
  }

  const stats = [
    {
      label: "Chiffre d'affaires",
      value: `${(revenue / 1000).toFixed(0)}K TND`,
      icon: DollarSign,
      color: "text-green-600 dark:text-green-400",
      bgColor: "bg-green-50 dark:bg-green-900/20",
      href: "/admin/amen/facturation/factures",
    },
    {
      label: "Dossiers",
      value: totalDossiers.toString(),
      icon: FolderOpen,
      color: "text-amen-primary dark:text-amen-primary-light",
      bgColor: "bg-amen-primary/10 dark:bg-amen-primary/20",
      href: "/admin/amen/dossiers",
    },
    {
      label: "Factures en attente",
      value: pendingInvoices.toString(),
      icon: Receipt,
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-900/20",
      href: "/admin/amen/facturation/factures",
    },
    {
      label: "Gains nets",
      value: netProfit >= 0 
        ? `+${netProfit.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} TND`
        : `${netProfit.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} TND`,
      icon: TrendingUp,
      color: netProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400",
      bgColor: netProfit >= 0 ? "bg-green-50 dark:bg-green-900/20" : "bg-red-50 dark:bg-red-900/20",
      href: "/admin/amen/depenses",
    },
  ]

  const quickActions = [
    {
      label: "Nouveau dossier",
      href: "/admin/amen/dossiers/new",
      icon: FolderOpen,
      color: "from-amen-primary to-amen-primary-dark",
    },
    {
      label: "Nouveau devis",
      href: "/admin/amen/facturation/devis/new",
      icon: FileText,
      color: "from-purple-500 to-purple-600",
    },
    {
      label: "Nouvelle dépense",
      href: "/admin/amen/depenses/new",
      icon: Receipt,
      color: "from-amber-500 to-amber-600",
    },
    {
      label: "Nouvel article",
      href: "/admin/amen/articles/new",
      icon: Newspaper,
      color: "from-blue-500 to-blue-600",
    },
  ]

  const stepLabels = ["Conseil", "Sourcing", "Transfert", "Transit", "Homologation", "Livraison"]
  const stepStats = stepLabels.map((label, index) => ({
    label,
    value: dossiersByStep[index],
    step: Object.values(DossierStep)[index] as DossierStep,
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Dashboard AMEN
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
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

      {/* Dossiers par étape */}
      <Card className="border-slate-200 dark:border-slate-700">
        <CardHeader>
          <CardTitle>Dossiers par étape ({selectedYear})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {stepStats.map((stat) => (
              <Link
                key={stat.step}
                href={`/admin/amen/dossiers?step=${stat.step}`}
                className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <div className="text-2xl font-bold text-amen-primary mb-1">{stat.value}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">{stat.label}</div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Graphiques */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Graphique des dossiers */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Dossiers {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DossiersChart data={chartData} />
          </CardContent>
        </Card>

        {/* Graphique des factures */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Factures {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FacturesChart data={chartData} />
          </CardContent>
        </Card>

        {/* Graphique des gains nets */}
        <Card className="border-slate-200 dark:border-slate-700 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Gains nets {selectedYear} (Factures - Dépenses)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ProfitChart data={chartData} />
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions & Recent Expenses */}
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

        {/* Recent Expenses */}
        <Card className="border-slate-200 dark:border-slate-700">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                Dépenses récentes
              </CardTitle>
              <Link
                href="/admin/amen/depenses"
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
                    href={`/admin/amen/depenses/${expense.id}`}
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
      </div>

      {/* Alerts */}
      {(dossiersBloques > 0 || dossiersRisque > 0) && (
        <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-100">
              <AlertCircle className="h-5 w-5" />
              Alertes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {dossiersBloques > 0 && (
                <Link
                  href="/admin/amen/dossiers?risk=HIGH"
                  className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-lg border border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium text-amber-900 dark:text-amber-100">
                      {dossiersBloques} dossier(s) bloqué(s)
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </Link>
              )}
              {dossiersRisque > 0 && (
                <Link
                  href="/admin/amen/dossiers?risk=MEDIUM"
                  className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-lg border border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium text-amber-900 dark:text-amber-100">
                      {dossiersRisque} dossier(s) à risque
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Navigation rapide */}
      <Card className="border-slate-200 dark:border-slate-700">
        <CardHeader>
          <CardTitle>Navigation rapide</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Dossiers", href: "/admin/amen/dossiers", icon: FolderOpen },
              { label: "Facturation", href: "/admin/amen/facturation", icon: Receipt },
              { label: "Drive", href: "/admin/amen/documents", icon: FileText },
              { label: "Dépenses", href: "/admin/amen/depenses", icon: CreditCard },
            ].map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-4 transition-all hover:border-amen-primary dark:hover:border-amen-primary-light hover:bg-amen-primary/5 dark:hover:bg-amen-primary/10"
                >
                  <Icon className="h-5 w-5 text-amen-primary dark:text-amen-primary-light" />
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
