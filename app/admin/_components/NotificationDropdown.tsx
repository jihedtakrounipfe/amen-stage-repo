"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { Bell, Check, MessageSquare, Calendar, Mail, ExternalLink, ChevronRight } from "lucide-react"
import * as Popover from "@radix-ui/react-popover"
import { cn } from "@/lib/utils"
import { markNotificationAsRead, markAllNotificationsAsRead } from "@/app/actions/notification-read"
import { NotificationStatus, NotificationTrigger } from "@prisma/client"
import { useRouter } from "next/navigation"

interface Notification {
  id: string
  status: NotificationStatus
  trigger: NotificationTrigger
  createdAt: Date | string
  readAt: Date | string | null
  rule: {
    template: any
    step: {
      label: string
      stepKey: string
    }
  } | null
  workflow: {
    sale: {
      id: string
      saleNumber: string
      client: {
        id: string
        name: string | null
        email: string
      } | null
    } | null
  } | null
  channels: any
  metadata: any
}

interface NotificationDropdownProps {
  theme?: "default" | "trading" | "amen"
  notifications: Notification[]
  unreadCount: number
}

// Fonction pour obtenir les couleurs selon le type de notification
function getNotificationColors(trigger: NotificationTrigger, isRead: boolean) {
  const colors = {
    STEP_STARTED: {
      bg: "from-blue-50/70 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/20",
      border: "border-blue-500",
      text: "text-blue-900 dark:text-blue-100",
      badge: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300",
      dot: "bg-blue-500",
      hover: "hover:bg-blue-100 dark:hover:bg-blue-900/50",
    },
    STEP_COMPLETED: {
      bg: "from-slate-50/70 to-blue-50/50 dark:from-slate-950/30 dark:to-blue-950/20",
      border: "border-slate-500",
      text: "text-slate-900 dark:text-slate-100",
      badge: "bg-slate-100 dark:bg-slate-900/30 text-slate-700 dark:text-slate-300",
      dot: "bg-slate-500",
      hover: "hover:bg-slate-100 dark:hover:bg-slate-900/50",
    },
    STEP_OVERDUE: {
      bg: "from-red-50/70 to-rose-50/50 dark:from-red-950/30 dark:to-rose-950/20",
      border: "border-red-500",
      text: "text-red-900 dark:text-red-100",
      badge: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300",
      dot: "bg-red-500",
      hover: "hover:bg-red-100 dark:hover:bg-red-900/50",
    },
    STEP_BLOCKED: {
      bg: "from-amber-50/70 to-yellow-50/50 dark:from-amber-950/30 dark:to-yellow-950/20",
      border: "border-amber-500",
      text: "text-amber-900 dark:text-amber-100",
      badge: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300",
      dot: "bg-amber-500",
      hover: "hover:bg-amber-100 dark:hover:bg-amber-900/50",
    },
  }

  const triggerColors = colors[trigger] || colors.STEP_STARTED

  // Si la notification est lue, retourner des couleurs neutres
  if (isRead) {
    return {
      bg: "bg-slate-50 dark:bg-slate-800/80",
      border: "border-slate-300 dark:border-slate-600",
      text: "text-slate-500 dark:text-slate-400",
      badge: "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400",
      dot: "bg-slate-400",
      hover: "hover:bg-slate-100 dark:hover:bg-slate-700/90",
    }
  }

  return {
    bg: `bg-gradient-to-r ${triggerColors.bg}`,
    border: triggerColors.border,
    text: triggerColors.text,
    badge: triggerColors.badge,
    dot: triggerColors.dot,
    hover: triggerColors.hover,
  }
}

// Fonction utilitaire pour vérifier si une notification est lue
// Gère les cas: null, undefined, string vide, Date, string ISO
function isNotificationRead(readAt: Date | string | null | undefined): boolean {
  // Cas null/undefined
  if (readAt === null || readAt === undefined) {
    return false
  }
  
  // Cas string vide
  if (readAt === "") {
    return false
  }
  
  // Si c'est une string, vérifier qu'elle n'est pas vide et qu'elle peut être parsée en date valide
  if (typeof readAt === "string") {
    const trimmed = readAt.trim()
    if (trimmed === "" || trimmed === "null" || trimmed === "undefined") {
      return false
    }
    try {
      const date = new Date(trimmed)
      const isValid = !isNaN(date.getTime())
      return isValid
    } catch {
      return false
    }
  }
  
  // Si c'est une Date, vérifier qu'elle est valide
  if (readAt instanceof Date) {
    return !isNaN(readAt.getTime())
  }
  
  return false
}

export function NotificationDropdown({ theme = "default", notifications, unreadCount }: NotificationDropdownProps) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const isTrading = theme === "trading"
  const isAmen = theme === "amen"

  // Normaliser les notifications et calculer le unreadCount réel
  const normalizedNotifications = useMemo(() => {
    return notifications.map((n) => ({
      ...n,
      // S'assurer que readAt est normalisé (string ou null)
      readAt: n.readAt === null || n.readAt === undefined 
        ? null 
        : typeof n.readAt === "string" 
        ? n.readAt 
        : n.readAt instanceof Date 
        ? n.readAt.toISOString() 
        : null,
    }))
  }, [notifications])

  // Calculer le unreadCount réel à partir des notifications normalisées
  const actualUnreadCount = useMemo(() => {
    return normalizedNotifications.filter((n) => !isNotificationRead(n.readAt)).length
  }, [normalizedNotifications])

  // State local pour les mises à jour optimistes
  const [localNotifications, setLocalNotifications] = useState(normalizedNotifications)
  const [localUnreadCount, setLocalUnreadCount] = useState(actualUnreadCount)

  // Synchroniser avec les props quand elles changent
  useEffect(() => {
    setLocalNotifications(normalizedNotifications)
    setLocalUnreadCount(actualUnreadCount)
  }, [normalizedNotifications, actualUnreadCount])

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

  const handleMarkAsRead = async (notificationId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    // Mise à jour optimiste de l'UI
    const now = new Date().toISOString()
    const updatedNotifications = localNotifications.map((n) =>
      n.id === notificationId ? { ...n, readAt: now } : n
    )
    setLocalNotifications(updatedNotifications)
    
    // Recalculer le unreadCount
    const newUnreadCount = updatedNotifications.filter((n) => !isNotificationRead(n.readAt)).length
    setLocalUnreadCount(newUnreadCount)
    
    try {
      const result = await markNotificationAsRead(notificationId)
      if (result.error) {
        // En cas d'erreur, restaurer l'état précédent
        setLocalNotifications(normalizedNotifications)
        setLocalUnreadCount(actualUnreadCount)
        console.error("Error marking notification as read:", result.error)
      } else {
        // Forcer le refresh pour synchroniser avec le serveur
        router.refresh()
      }
    } catch (error) {
      // En cas d'erreur, restaurer l'état précédent
      setLocalNotifications(normalizedNotifications)
      setLocalUnreadCount(actualUnreadCount)
      console.error("Error marking notification as read:", error)
    }
  }

  const handleMarkAllAsRead = async () => {
    if (localUnreadCount === 0) return
    
    // Mise à jour optimiste de l'UI - marquer toutes les non lues comme lues
    const now = new Date().toISOString()
    const updatedNotifications = localNotifications.map((n) => ({
      ...n,
      readAt: isNotificationRead(n.readAt) ? n.readAt : now,
    }))
    setLocalNotifications(updatedNotifications)
    setLocalUnreadCount(0)
    
    try {
      const result = await markAllNotificationsAsRead()
      if (result.error) {
        // En cas d'erreur, restaurer l'état précédent
        setLocalNotifications(normalizedNotifications)
        setLocalUnreadCount(actualUnreadCount)
        console.error("Error marking all notifications as read:", result.error)
      } else {
        // Forcer le refresh pour synchroniser avec le serveur
        router.refresh()
        setOpen(false)
      }
    } catch (error) {
      // En cas d'erreur, restaurer l'état précédent
      setLocalNotifications(normalizedNotifications)
      setLocalUnreadCount(actualUnreadCount)
      console.error("Error marking all notifications as read:", error)
    }
  }

  const getNotificationContent = (notification: Notification) => {
    if (!notification.rule || !notification.workflow?.sale) {
      return {
        subject: "Notification",
        body: "Aucun message disponible",
        saleNumber: "N/A",
        clientName: "",
      }
    }

    const template = notification.rule.template as any
    const metadata = notification.metadata as any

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

    return {
      subject,
      body,
      saleNumber: notification.workflow.sale.saleNumber,
      clientName: context.clientName,
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "relative p-2 rounded-lg transition-all duration-200 hover:scale-105 flex items-center justify-center",
            isTrading
              ? "text-[rgba(10,14,26,0.75)] dark:text-[rgba(248,249,255,0.75)] hover:bg-[rgba(46,58,95,0.04)] dark:hover:bg-[rgba(62,78,111,0.15)] hover:text-[#000000] dark:hover:text-[#F8F9FF]"
              : isAmen
              ? "text-[#334155] dark:text-[rgba(248,250,255,0.75)] hover:bg-[#F8FAFF] dark:hover:bg-[rgba(79,70,229,0.15)] hover:text-[#0F172A] dark:hover:text-[#F8FAFF]"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          )}
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5 flex-shrink-0" />
          {localUnreadCount > 0 && (
            <span
              className={cn(
                "absolute -top-1 -right-1 flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold text-white shadow-lg animate-pulse",
                "bg-gradient-to-br from-red-500 via-red-600 to-red-700 ring-2 ring-white dark:ring-slate-800"
              )}
            >
              {localUnreadCount > 9 ? "9+" : localUnreadCount}
            </span>
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          className={cn(
            "z-50 w-[380px] rounded-xl border bg-white dark:bg-slate-800 shadow-2xl",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2",
            "data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
            isTrading
              ? "border-trading-primary/20"
              : isAmen
              ? "border-amen-primary/20"
              : "border-slate-200 dark:border-slate-700"
          )}
          sideOffset={8}
          align="end"
        >
          {/* Header */}
          <div
            className={cn(
              "px-6 py-5 border-b relative overflow-hidden",
              isTrading
                ? "bg-gradient-to-br from-trading-primary/12 via-slate-50/80 to-blue-50/60 dark:from-trading-primary/20 dark:via-slate-900/40 dark:to-blue-950/30 border-trading-primary/25 shadow-lg"
                : isAmen
                ? "bg-gradient-to-br from-amen-primary/12 via-indigo-50/80 to-blue-50/60 dark:from-amen-primary/20 dark:via-indigo-900/40 dark:to-blue-950/30 border-amen-primary/25 shadow-lg"
                : "bg-gradient-to-br from-purple-50/70 via-indigo-50/50 to-violet-50/40 dark:from-purple-900/25 dark:via-indigo-900/20 dark:to-violet-900/15 border-slate-200 dark:border-slate-700 shadow-lg"
            )}
          >
            {/* Effet de brillance en arrière-plan avec animation */}
            <div className="absolute inset-0 opacity-20">
              <div className={cn(
                "absolute top-0 right-0 w-40 h-40 rounded-full blur-3xl animate-pulse",
                isTrading
                  ? "bg-trading-primary"
                  : isAmen
                  ? "bg-amen-primary"
                  : "bg-purple-500"
              )} />
            </div>
            
            {/* Motif décoratif subtil */}
            <div className="absolute inset-0 opacity-5">
              <div className="absolute inset-0" style={{
                backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
                backgroundSize: '24px 24px'
              }} />
            </div>
            
            <div className="flex items-center relative z-10">
              <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                <div className={cn(
                  "p-2.5 rounded-lg shadow-md flex-shrink-0",
                  isTrading
                    ? "bg-gradient-to-br from-trading-primary to-trading-primary-dark"
                    : isAmen
                    ? "bg-gradient-to-br from-amen-primary to-amen-primary-dark"
                    : "bg-gradient-to-br from-purple-600 to-indigo-600"
                )}>
                  <Bell className="h-5 w-5 text-white" />
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight whitespace-nowrap">
                    Notifications
                  </h3>
                  {localUnreadCount > 0 && (
                    <span
                      className={cn(
                        "flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-bold text-white shadow-lg",
                        "bg-gradient-to-r from-red-500 to-red-600 ring-2 ring-white/50 dark:ring-slate-800/50"
                      )}
                    >
                      {localUnreadCount > 9 ? "9+" : localUnreadCount}
                    </span>
                  )}
                </div>
              </div>
              {localUnreadCount > 0 && (
                <div className="flex items-center flex-shrink-0">
                  <button
                    onClick={handleMarkAllAsRead}
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-all duration-200 whitespace-nowrap",
                      "hover:shadow-md hover:scale-105 active:scale-95",
                      isTrading
                        ? "bg-trading-primary/15 dark:bg-trading-primary/25 text-trading-primary dark:text-trading-primary-light hover:bg-trading-primary/25 dark:hover:bg-trading-primary/35 border border-trading-primary/40 dark:border-trading-primary/50 shadow-sm"
                        : isAmen
                        ? "bg-amen-primary/15 dark:bg-amen-primary/25 text-amen-primary dark:text-amen-primary-light hover:bg-amen-primary/25 dark:hover:bg-amen-primary/35 border border-amen-primary/40 dark:border-amen-primary/50 shadow-sm"
                        : "bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-900/70 border border-purple-300 dark:border-purple-700 shadow-sm"
                    )}
                    title="Tout marquer comme lu"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Tout lire</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[400px] overflow-y-auto">
            {localNotifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="h-12 w-12 mx-auto mb-3 text-slate-400 dark:text-slate-500" />
                <p className="text-sm text-slate-600 dark:text-slate-400">Aucune notification</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-700">
                {localNotifications.map((notification) => {
                  // Vérifier si la notification est lue en utilisant la fonction utilitaire
                  const isRead = isNotificationRead(notification.readAt)
                  const content = getNotificationContent(notification)
                  const channels = (notification.channels as string[]) || []
                  
                  // Obtenir les couleurs selon le type de notification
                  const colors = getNotificationColors(notification.trigger, isRead)

                  return (
                    <div
                      key={notification.id}
                      className={cn(
                        "group relative block px-4 py-3 transition-all duration-200",
                        isRead
                          ? `${colors.bg} ${colors.hover} border-l-2 ${colors.border} opacity-75`
                          : `${colors.bg} hover:bg-slate-50 dark:hover:bg-slate-700/50 border-l-4 ${colors.border} shadow-sm opacity-100`
                      )}
                    >
                      <Link
                        href={notification.workflow?.sale ? `/admin/trading/ventes/${notification.workflow.sale.id}/workflow` : "#"}
                        onClick={async (e) => {
                          // Si la notification n'est pas lue, la marquer comme lue en arrière-plan
                          if (!isRead) {
                            // Ne pas bloquer la navigation, marquer comme lu en arrière-plan
                            handleMarkAsRead(notification.id, e).catch((error) => {
                              console.error("Error marking notification as read:", error)
                            })
                          }
                          setOpen(false)
                        }}
                        className="block"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <h4
                                className={cn(
                                  "text-sm font-semibold line-clamp-1",
                                  !isRead ? `${colors.text} font-bold` : "text-slate-500 dark:text-slate-400 font-medium"
                                )}
                              >
                                {content.subject}
                              </h4>
                              {!isRead && (
                                <span
                                  className={cn(
                                    "w-2 h-2 rounded-full flex-shrink-0 mt-1.5 animate-pulse",
                                    colors.dot
                                  )}
                                />
                              )}
                            </div>
                            <p
                              className={cn(
                                "text-xs line-clamp-2 mb-2",
                                isRead ? "text-slate-400 dark:text-slate-500" : "text-slate-600 dark:text-slate-300"
                              )}
                            >
                              {content.body}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              {notification.workflow?.sale && (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium",
                                    colors.badge
                                  )}
                                >
                                  <MessageSquare className="h-3 w-3" />
                                  {content.saleNumber}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700">
                                <Calendar className="h-3 w-3" />
                                {formatDate(notification.createdAt)}
                              </span>
                              {channels.includes("EMAIL") && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30">
                                  <Mail className="h-3 w-3" />
                                  Email
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                      {!isRead && (
                        <button
                          onClick={(e) => handleMarkAsRead(notification.id, e)}
                          className={cn(
                            "absolute top-3 right-3 p-1.5 rounded-lg transition-all flex-shrink-0 opacity-0 group-hover:opacity-100 hover:scale-110",
                            colors.hover,
                            colors.text.replace("900", "700").replace("100", "300")
                          )}
                          title="Marquer comme lu"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {localNotifications.length > 0 && (
            <div
              className={cn(
                "px-4 py-3 border-t relative overflow-hidden",
                isTrading
                  ? "border-trading-primary/20 bg-gradient-to-r from-trading-primary/5 via-slate-50/40 to-blue-50/30 dark:from-trading-primary/10 dark:via-slate-900/20 dark:to-blue-950/15"
                  : isAmen
                  ? "border-amen-primary/20 bg-gradient-to-r from-amen-primary/5 via-indigo-50/40 to-blue-50/30 dark:from-amen-primary/10 dark:via-indigo-900/20 dark:to-blue-950/15"
                  : "border-slate-200 dark:border-slate-700 bg-gradient-to-r from-purple-50/30 via-indigo-50/20 to-violet-50/10 dark:from-purple-900/10 dark:via-indigo-900/10 dark:to-violet-900/10"
              )}
            >
              <Link
                href="/admin/notifications"
                onClick={() => setOpen(false)}
                className={cn(
                  "group/link flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200",
                  "hover:scale-[1.02] hover:shadow-md",
                  isTrading
                    ? "bg-gradient-to-r from-trading-primary to-trading-primary-dark text-white hover:from-trading-primary-dark hover:to-trading-primary shadow-lg hover:shadow-trading-primary/30"
                    : isAmen
                    ? "bg-gradient-to-r from-amen-primary to-amen-primary-dark text-white hover:from-amen-primary-dark hover:to-amen-primary shadow-lg hover:shadow-amen-primary/30"
                    : "bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:from-purple-700 hover:to-indigo-700 shadow-lg hover:shadow-purple-500/30"
                )}
              >
                <span>Voir toutes les notifications</span>
                <ChevronRight className="h-4 w-4 group-hover/link:translate-x-1 transition-transform duration-200" />
              </Link>
            </div>
          )}

          <Popover.Arrow
            className={cn(
              "fill-white dark:fill-slate-800",
              isTrading ? "stroke-trading-primary/20" : isAmen ? "stroke-amen-primary/20" : "stroke-slate-200 dark:stroke-slate-700"
            )}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
