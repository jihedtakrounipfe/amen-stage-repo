"use client"

import Link from "next/link"
import { Check, MessageSquare, Calendar, Mail, Bell, ExternalLink } from "lucide-react"
import { cn } from "@/lib/utils"
import { markNotificationAsRead } from "@/app/actions/notification-read"
import { NotificationStatus } from "@prisma/client"
import { useState } from "react"
import { useRouter } from "next/navigation"

interface NotificationCardProps {
  notification: {
    id: string
    status: NotificationStatus
    createdAt: Date | string
    readAt: Date | string | null
    rule: {
      template: any
      step: {
        label: string
        stepKey: string
      }
    }
    workflow: {
      sale: {
        id: string
        saleNumber: string
        client: {
          id: string
          name: string | null
          email: string
        }
      }
    }
    channels: any
    metadata: any
  }
  theme?: "default" | "trading" | "amen"
}

export function NotificationCard({ notification, theme = "trading" }: NotificationCardProps) {
  const [isRead, setIsRead] = useState(notification.readAt !== null)
  const router = useRouter()
  const isTrading = theme === "trading"
  const isAmen = theme === "amen"

  const template = notification.rule.template as any
  const metadata = notification.metadata as any
  const channels = notification.channels as string[]

  // Remplacer les placeholders
  const context = {
    stepLabel: metadata?.stepLabel || notification.rule.step.label,
    saleNumber: metadata?.saleNumber || notification.workflow.sale.saleNumber,
    clientName: metadata?.clientName || notification.workflow.sale.client?.name || notification.workflow.sale.client?.email || "",
    stepKey: metadata?.stepKey || notification.rule.step.stepKey,
  }

  const replaceTemplateVariables = (template: string, context: any): string => {
    let result = template
    for (const [key, value] of Object.entries(context)) {
      const regex = new RegExp(`\\{${key}\\}`, "g")
      result = result.replace(regex, String(value))
    }
    return result
  }

  const subject = template?.subject
    ? replaceTemplateVariables(template.subject, context)
    : "Notification"
  const body = template?.body
    ? replaceTemplateVariables(template.body, context)
    : "Aucun message"

  const getStatusConfig = (status: NotificationStatus) => {
    switch (status) {
      case "SENT":
        return {
          icon: "✓",
          label: "Envoyée",
          color: "emerald",
          bgColor: "bg-gradient-to-br from-emerald-400 to-teal-500 dark:from-emerald-600 dark:to-teal-700",
          textColor: "text-emerald-700 dark:text-emerald-300",
          borderColor: "border-emerald-300 dark:border-emerald-700",
        }
      case "FAILED":
        return {
          icon: "✗",
          label: "Échouée",
          color: "red",
          bgColor: "bg-gradient-to-br from-red-400 to-rose-500 dark:from-red-600 dark:to-rose-700",
          textColor: "text-red-700 dark:text-red-300",
          borderColor: "border-red-300 dark:border-red-700",
        }
      case "PENDING":
        return {
          icon: "⏱",
          label: "En attente",
          color: "amber",
          bgColor: "bg-gradient-to-br from-amber-400 to-yellow-500 dark:from-amber-600 dark:to-yellow-700",
          textColor: "text-amber-700 dark:text-amber-300",
          borderColor: "border-amber-300 dark:border-amber-700",
        }
      default:
        return {
          icon: "🔔",
          label: "Inconnu",
          color: "slate",
          bgColor: "bg-slate-400",
          textColor: "text-slate-500 dark:text-slate-400",
          borderColor: "border-slate-300 dark:border-slate-700",
        }
    }
  }

  const statusConfig = getStatusConfig(notification.status)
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

  const handleMarkAsRead = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isRead) {
      await markNotificationAsRead(notification.id)
      setIsRead(true)
      router.refresh()
    }
  }

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border transition-all duration-300",
        "hover:shadow-xl hover:scale-[1.01]",
        !isRead
          ? isTrading
            ? "bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-cyan-50/50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-cyan-950/20 border-l-4 border-emerald-500 shadow-lg"
            : isAmen
            ? "bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-purple-50/50 dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-purple-950/20 border-l-4 border-blue-500 shadow-lg"
            : "bg-gradient-to-r from-violet-50/90 via-fuchsia-50/70 to-pink-50/50 dark:from-violet-950/40 dark:via-fuchsia-950/30 dark:to-pink-950/20 border-l-4 border-violet-500 shadow-lg"
          : "bg-white/70 dark:bg-slate-800/70 hover:bg-white/90 dark:hover:bg-slate-800/90 border-l-4 border-slate-300 dark:border-slate-600 opacity-70"
      )}
    >
      <Link
        href={`/admin/trading/ventes/${notification.workflow.sale.id}/workflow`}
        className="block p-5"
      >
        <div className="flex items-start gap-4">
          {/* Status Icon */}
          <div
            className={cn(
              "p-3 rounded-xl flex-shrink-0 shadow-lg",
              statusConfig.bgColor
            )}
          >
            <span className="text-white font-bold text-lg">{statusConfig.icon}</span>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3 mb-2">
              <h3
                className={cn(
                  "text-base font-bold line-clamp-1 group-hover:underline",
                  !isRead
                    ? isTrading
                      ? "text-emerald-900 dark:text-emerald-100 group-hover:text-emerald-700"
                      : isAmen
                      ? "text-blue-900 dark:text-blue-100 group-hover:text-blue-700"
                      : "text-violet-900 dark:text-violet-100 group-hover:text-violet-700"
                    : "text-slate-600 dark:text-slate-400"
                )}
              >
                {subject}
              </h3>
              {!isRead && (
                <span
                  className={cn(
                    "w-3 h-3 rounded-full flex-shrink-0 mt-1.5 animate-pulse shadow-lg",
                    isTrading
                      ? "bg-gradient-to-br from-emerald-500 to-teal-500 ring-2 ring-emerald-400/50"
                      : isAmen
                      ? "bg-gradient-to-br from-blue-500 to-indigo-500 ring-2 ring-blue-400/50"
                      : "bg-gradient-to-br from-violet-500 to-fuchsia-500 ring-2 ring-violet-400/50"
                  )}
                />
              )}
            </div>
            <p
              className={cn(
                "text-sm line-clamp-2 mb-4 leading-relaxed",
                !isRead ? "text-slate-700 dark:text-slate-300" : "text-slate-500 dark:text-slate-400"
              )}
            >
              {body}
            </p>

            {/* Metadata */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm",
                  isTrading
                    ? "bg-gradient-to-r from-emerald-200 to-teal-200 dark:from-emerald-800 dark:to-teal-800 text-emerald-900 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-700"
                    : isAmen
                    ? "bg-gradient-to-r from-blue-200 to-indigo-200 dark:from-blue-800 dark:to-indigo-800 text-blue-900 dark:text-blue-100 border border-blue-300 dark:border-blue-700"
                    : "bg-gradient-to-r from-violet-200 to-fuchsia-200 dark:from-violet-800 dark:to-fuchsia-800 text-violet-900 dark:text-violet-100 border border-violet-300 dark:border-violet-700"
                )}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {notification.workflow.sale.saleNumber}
              </span>

              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold",
                  "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(notification.createdAt)}
              </span>

              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border",
                  statusConfig.bgColor,
                  "text-white border-white/20"
                )}
              >
                {statusConfig.label}
              </span>

              {channels.includes("EMAIL") && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </span>
              )}

              {channels.includes("IN_APP") && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                  <Bell className="h-3.5 w-3.5" />
                  In-App
                </span>
              )}

              <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto">
                {notification.rule.step.label}
              </span>
            </div>
          </div>

          {/* Arrow */}
          <ExternalLink className="h-5 w-5 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex-shrink-0 mt-1" />
        </div>
      </Link>

      {/* Bouton Marquer comme lu */}
      {!isRead && (
        <button
          onClick={handleMarkAsRead}
          className={cn(
            "absolute top-4 right-4 p-2 rounded-lg transition-all duration-200",
            "opacity-0 group-hover:opacity-100 hover:scale-110 shadow-lg",
            isTrading
              ? "bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/50 dark:hover:bg-emerald-800 text-emerald-700 dark:text-emerald-300"
              : isAmen
              ? "bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/50 dark:hover:bg-blue-800 text-blue-700 dark:text-blue-300"
              : "bg-violet-100 hover:bg-violet-200 dark:bg-violet-900/50 dark:hover:bg-violet-800 text-violet-700 dark:text-violet-300"
          )}
          title="Marquer comme lu"
        >
          <Check className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}


