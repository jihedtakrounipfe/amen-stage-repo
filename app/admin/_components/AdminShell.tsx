import { AdminShellClient } from "./AdminShellClient"
import { getNotificationsData } from "./NotificationIconWrapper"
import type { AdminNavItem } from "./nav"

export async function AdminShell({
  title,
  subtitle,
  switchToLabel,
  switchToHref,
  navItems,
  structureItems,
  children,
  theme = "default",
}: {
  title: string
  subtitle?: string
  switchToLabel?: string
  switchToHref?: string
  navItems: AdminNavItem[]
  structureItems?: AdminNavItem[]
  children: React.ReactNode
  theme?: "default" | "trading" | "amen"
}) {
  const { notifications, unreadCount } = await getNotificationsData()

  return (
    <AdminShellClient
      title={title}
      subtitle={subtitle}
      switchToLabel={switchToLabel}
      switchToHref={switchToHref}
      navItems={navItems}
      structureItems={structureItems}
      theme={theme}
      notifications={notifications}
      unreadCount={unreadCount}
    >
      {children}
    </AdminShellClient>
  )
}



