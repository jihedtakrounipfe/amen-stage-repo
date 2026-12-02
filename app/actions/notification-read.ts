"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser } from "@/lib/rbac"
import { revalidatePath } from "next/cache"

export async function markNotificationAsRead(notificationId: string) {
  try {
    const user = await getSessionUser()
    if (!user) {
      return { error: "Non authentifié" }
    }

    await prisma.notificationLog.update({
      where: { id: notificationId },
      data: {
        readAt: new Date(),
      },
    })

    // Revalider toutes les pages qui affichent des notifications
    revalidatePath("/admin/notifications")
    revalidatePath("/admin/trading")
    revalidatePath("/admin/amen")
    return { success: true }
  } catch (error: any) {
    console.error("Error marking notification as read:", error)
    return { error: error.message || "Erreur lors du marquage de la notification" }
  }
}

export async function markAllNotificationsAsRead() {
  try {
    const user = await getSessionUser()
    if (!user) {
      return { error: "Non authentifié" }
    }

    // Marquer toutes les notifications non lues comme lues
    await prisma.notificationLog.updateMany({
      where: {
        readAt: null,
        status: "SENT",
      },
      data: {
        readAt: new Date(),
      },
    })

    // Revalider toutes les pages qui affichent des notifications
    revalidatePath("/admin/notifications")
    revalidatePath("/admin/trading")
    revalidatePath("/admin/amen")
    return { success: true }
  } catch (error: any) {
    console.error("Error marking all notifications as read:", error)
    return { error: error.message || "Erreur lors du marquage des notifications" }
  }
}


