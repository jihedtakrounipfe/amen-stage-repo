import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { AdminShell } from "@/app/admin/_components/AdminShell"
import { getAdminNavConfig } from "@/app/admin/_components/nav"
import { getUserPermissionKeys } from "@/lib/rbac"
import { getSessionUser } from "@/lib/rbac"
import Link from "next/link"
import { Bell, CheckCircle2, XCircle, Clock } from "lucide-react"
import { NotificationStatus, NotificationTrigger } from "@prisma/client"
import { NotificationCard } from "./_components/NotificationCard"
import { NotificationFilters } from "./_components/NotificationFilters"
import { Suspense } from "react"

interface NotificationsPageProps {
  searchParams: Promise<{
    status?: string
    read?: string
    trigger?: string
    period?: string
  }>
}

export default async function NotificationsPage({ searchParams }: NotificationsPageProps) {
  const user = await getSessionUser()
  await requirePermission("trading:ventes:read")

  // Attendre les searchParams (Next.js 15)
  const params = await searchParams

  // Récupérer les paramètres de filtrage
  const statusFilterParam = params.status
  const readFilter = params.read // "read", "unread", ou undefined
  const triggerFilterParam = params.trigger
  const periodFilter = params.period || "30"

  // Construire la clause where
  const where: any = {}

  // Filtre par période (toujours appliqué par défaut si aucun filtre spécifique)
  if (periodFilter && periodFilter !== "all") {
    const days = parseInt(periodFilter)
    if (!isNaN(days)) {
      where.createdAt = {
        gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
      }
    }
  } else if (!statusFilterParam && !readFilter && !triggerFilterParam) {
    // Par défaut, afficher les 30 derniers jours si aucun filtre n'est appliqué
    where.createdAt = {
      gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    }
  }

  // Filtre par statut
  if (statusFilterParam && statusFilterParam !== "all") {
    where.status = statusFilterParam as NotificationStatus
  }

  // Filtre par trigger
  if (triggerFilterParam && triggerFilterParam !== "all") {
    where.trigger = triggerFilterParam as NotificationTrigger
  }

  // Filtre par état de lecture
  if (readFilter === "read") {
    where.readAt = { not: null }
  } else if (readFilter === "unread") {
    where.readAt = null
  }

  // Récupérer les notifications avec filtres
  const notifications = await prisma.notificationLog.findMany({
    where,
    select: {
      id: true,
      status: true,
      createdAt: true,
      readAt: true,
      trigger: true,
      channels: true,
      metadata: true,
      workflow: {
        include: {
          sale: {
            select: {
              id: true,
              saleNumber: true,
              client: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
        },
      },
      rule: {
        select: {
          template: true,
          step: {
            select: {
              label: true,
              stepKey: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 100, // Augmenté pour permettre plus de résultats avec filtres
  })

  const keys = await getUserPermissionKeys(user.id)
  const navConfig = getAdminNavConfig("TRADING")
  const mainItems = navConfig.mainItems.filter(
    (i) => !i.permissionKey || keys.includes(i.permissionKey)
  )
  const structureItems = navConfig.structureItems.filter(
    (i) => !i.permissionKey || keys.includes(i.permissionKey)
  )

  const getStatusConfig = (status: NotificationStatus) => {
    switch (status) {
      case "SENT":
        return {
          icon: CheckCircle2,
          label: "Envoyée",
          color: "green",
          bgColor: "bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900/30 dark:to-emerald-900/30",
          textColor: "text-green-700 dark:text-green-400",
          borderColor: "border-green-200 dark:border-green-800",
        }
      case "FAILED":
        return {
          icon: XCircle,
          label: "Échouée",
          color: "red",
          bgColor: "bg-gradient-to-br from-red-100 to-rose-100 dark:from-red-900/30 dark:to-rose-900/30",
          textColor: "text-red-700 dark:text-red-400",
          borderColor: "border-red-200 dark:border-red-800",
        }
      case "PENDING":
        return {
          icon: Clock,
          label: "En attente",
          color: "amber",
          bgColor: "bg-gradient-to-br from-yellow-100 to-amber-100 dark:from-yellow-900/30 dark:to-amber-900/30",
          textColor: "text-amber-700 dark:text-amber-400",
          borderColor: "border-amber-200 dark:border-amber-800",
        }
      default:
        return {
          icon: Bell,
          label: "Inconnu",
          color: "slate",
          bgColor: "bg-slate-100 dark:bg-slate-700",
          textColor: "text-slate-500 dark:text-slate-400",
          borderColor: "border-slate-200 dark:border-slate-700",
        }
    }
  }

  const formatDate = (date: Date | string) => {
    const now = new Date()
    const dateObj = typeof date === "string" ? new Date(date) : date
    const diff = now.getTime() - dateObj.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 1) return "À l'instant"
    if (minutes < 60) return `Il y a ${minutes} min`
    if (hours < 24) return `Il y a ${hours}h`
    if (days < 7) return `Il y a ${days}j`
    return new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })
  }

  const sentCount = notifications.filter((n) => n.status === "SENT").length
  const pendingCount = notifications.filter((n) => n.status === "PENDING").length
  const failedCount = notifications.filter((n) => n.status === "FAILED").length

  return (
    <AdminShell
      title="Notifications"
      subtitle="Historique des notifications de workflow"
      switchToLabel="Dashboard"
      switchToHref="/admin/trading"
      navItems={mainItems}
      structureItems={structureItems}
      theme="trading"
    >
      <div className="space-y-6">
        {/* Filtres */}
        <Suspense fallback={<div className="h-32 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl animate-pulse" />}>
          <NotificationFilters />
        </Suspense>

        {/* Stats Cards */}
        {notifications.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-700 dark:text-green-400">Envoyées</p>
                  <p className="text-2xl font-bold text-green-900 dark:text-green-100 mt-1">{sentCount}</p>
                </div>
                <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
                  <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-amber-700 dark:text-amber-400">En attente</p>
                  <p className="text-2xl font-bold text-amber-900 dark:text-amber-100 mt-1">{pendingCount}</p>
                </div>
                <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                  <Clock className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-red-700 dark:text-red-400">Échouées</p>
                  <p className="text-2xl font-bold text-red-900 dark:text-red-100 mt-1">{failedCount}</p>
                </div>
                <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-lg">
                  <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Notifications List */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-trading-primary/10 via-purple-50/50 to-indigo-50/30 dark:from-trading-primary/20 dark:via-purple-900/20 dark:to-indigo-900/20 border-b border-slate-200 dark:border-slate-700 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-trading-primary to-trading-primary-dark rounded-lg shadow-sm">
                <Bell className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Toutes les notifications
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {notifications.length} notification{notifications.length > 1 ? "s" : ""} au total
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {notifications.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-indigo-100 dark:from-purple-900/30 dark:to-indigo-900/30 rounded-full mx-auto mb-6 flex items-center justify-center">
                  <Bell className="h-10 w-10 text-purple-600 dark:text-purple-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  Aucune notification
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Vous serez notifié des mises à jour importantes sur vos workflows
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {notifications.map((notification) => (
                  <NotificationCard key={notification.id} notification={notification} theme="trading" />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  )
}

