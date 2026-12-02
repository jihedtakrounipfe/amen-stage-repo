import { getSessionUser } from "@/lib/rbac"
import { ensureAmenGrosPermissions } from "@/lib/amen-gros-permissions"
import { GrosAdminChrome } from "./_components/GrosAdminChrome"
import "../../styles/hide-page-scrollbar.css"

export default async function AmenShopAdminLayout({ children }: { children: React.ReactNode }) {
  await getSessionUser()
  await ensureAmenGrosPermissions()

  return <GrosAdminChrome>{children}</GrosAdminChrome>
}
