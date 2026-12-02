import { prisma } from "@/lib/prisma"
import { getSessionUser } from "@/lib/rbac"
import { NotificationDropdown } from "./NotificationDropdown"

export async function getNotificationsData() {
  try {
    const user = await getSessionUser()
    if (!user) {
      return { notifications: [], unreadCount: 0 }
    }

    // Récupérer les notifications récentes (7 derniers jours)
    const notifications = await prisma.notificationLog.findMany({
      where: {
        status: "SENT",
        createdAt: {
          gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 derniers jours
        },
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        readAt: true, // Inclure readAt pour gérer les notifications lues
        trigger: true, // Inclure trigger pour les couleurs par type
        channels: true,
        metadata: true,
        workflow: {
          select: {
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
      orderBy: [
        // Trier: non lues en premier (readAt null), puis par date décroissante
        // Note: Prisma ne supporte pas directement nulls: "first", on trie manuellement après
        { createdAt: "desc" },
      ],
      take: 10, // Limiter à 10 notifications dans le dropdown
    })

    // Fonction utilitaire pour vérifier si une notification est lue
    const isRead = (readAt: Date | string | null | undefined): boolean => {
      if (readAt === null || readAt === undefined) return false
      if (typeof readAt === "string" && readAt.trim() === "") return false
      if (typeof readAt === "string") {
        const date = new Date(readAt)
        return !isNaN(date.getTime())
      }
      if (readAt instanceof Date) {
        return !isNaN(readAt.getTime())
      }
      return false
    }

    // Compter uniquement les notifications non lues
    const unreadCount = notifications.filter((n) => !isRead(n.readAt)).length

    // Trier manuellement: non lues en premier, puis par date décroissante
    const sortedNotifications = [...notifications]
      .sort((a, b) => {
        const aIsRead = isRead(a.readAt)
        const bIsRead = isRead(b.readAt)
        // Si l'une est lue et l'autre non, mettre la non lue en premier
        if (!aIsRead && bIsRead) return -1
        if (aIsRead && !bIsRead) return 1
        // Sinon, trier par date décroissante
        const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime()
        const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime()
        return dateB - dateA
      })
      // Normaliser les dates pour la sérialisation (Date -> string ISO)
      .map((n) => {
        // Fonction récursive pour convertir toutes les dates
        const convertDates = (obj: any): any => {
          if (!obj) return obj
          if (obj instanceof Date) {
            return obj.toISOString()
          }
          if (Array.isArray(obj)) {
            return obj.map(convertDates)
          }
          if (typeof obj === "object") {
            const converted: any = {}
            for (const [key, value] of Object.entries(obj)) {
              if (key === "createdAt" || key === "updatedAt" || key === "readAt" || key === "date" || key.endsWith("Date") || key.endsWith("At")) {
                converted[key] = value instanceof Date ? value.toISOString() : value
              } else {
                converted[key] = convertDates(value)
              }
            }
            return converted
          }
          return obj
        }

        return convertDates({
          ...n,
          createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
          readAt:
            n.readAt === null || n.readAt === undefined
              ? null
              : n.readAt instanceof Date
              ? n.readAt.toISOString()
              : typeof n.readAt === "string"
              ? n.readAt
              : null,
        })
      })

    return { notifications: sortedNotifications, unreadCount }
  } catch (error: any) {
    console.error("Error fetching notifications:", error?.message || error)
    return { notifications: [], unreadCount: 0 }
  }
}

export async function NotificationIconWrapper({
  theme = "default",
}: {
  theme?: "default" | "trading" | "amen"
}) {
  const { notifications, unreadCount } = await getNotificationsData()
  return <NotificationDropdown theme={theme} notifications={notifications} unreadCount={unreadCount} />
}

