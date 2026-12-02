import { Cormorant_Garamond, Outfit } from "next/font/google"
import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import { ensureAmenCarsPermissions } from "@/lib/amen-cars-permissions"
import { getNotificationsData } from "@/app/admin/_components/NotificationIconWrapper"
import { CarsAdminChrome } from "./_components/CarsAdminChrome"
import "../../styles/hide-page-scrollbar.css"
import "./cars-admin.css"

const carsSans = Outfit({
  subsets: ["latin"],
  variable: "--font-cars-sans",
  display: "swap",
})

const carsDisplay = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-cars-display",
  display: "swap",
})

export default async function AmenCarsAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getSessionUser()
  await ensureAmenCarsPermissions()
  const keys = await getUserPermissionKeys(user.id)
  const { notifications, unreadCount } = await getNotificationsData()

  return (
    <div className={`${carsSans.variable} ${carsDisplay.variable}`}>
      <CarsAdminChrome
        canCreate={keys.includes("amen:vehicles:create")}
        notifications={notifications}
        unreadCount={unreadCount}
      >
        {children}
      </CarsAdminChrome>
    </div>
  )
}
