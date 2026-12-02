import { getSessionUser } from "@/lib/rbac"
import { ensureTritonisShopPermissions } from "@/lib/tritonis-shop-permissions"
import { TritonisShopAdminChrome } from "./_components/TritonisShopAdminChrome"
import "../../styles/hide-page-scrollbar.css"

export default async function TritonisShopAdminLayout({ children }: { children: React.ReactNode }) {
  await getSessionUser()
  await ensureTritonisShopPermissions()
  return <TritonisShopAdminChrome>{children}</TritonisShopAdminChrome>
}
