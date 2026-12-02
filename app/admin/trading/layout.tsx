import { AdminShell } from "@/app/admin/_components/AdminShell"
import { getAdminNavConfig, type AdminNavItem } from "@/app/admin/_components/nav"
import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import "../../styles/hide-page-scrollbar.css"

import { getCompanyName } from "@/lib/brand"

const TRADING_COMPANY_NAME = getCompanyName("trading")

function filterNavItemsByPermissions(
  items: AdminNavItem[],
  permissionKeys: string[]
): AdminNavItem[] {
  return items
    .map((item) => {
      // Si l'item a des enfants, filtrer les enfants d'abord
      if (item.children) {
        const filteredChildren = item.children.filter(
          (child) => !child.permissionKey || permissionKeys.includes(child.permissionKey)
        )
        
        // Si l'item parent a une permission, vérifier qu'elle est présente
        // Sinon, si au moins un enfant est accessible, garder l'item parent
        if (item.permissionKey && !permissionKeys.includes(item.permissionKey)) {
          // Si le parent n'a pas la permission mais qu'il y a des enfants accessibles, garder le parent
          if (filteredChildren.length > 0) {
            return { ...item, children: filteredChildren }
          }
          return null
        }
        
        // Si tous les enfants sont filtrés, ne pas afficher le parent
        if (filteredChildren.length === 0) {
          return null
        }
        
        return { ...item, children: filteredChildren }
      }
      
      // Pour les items sans enfants, vérifier la permission
      if (item.permissionKey && !permissionKeys.includes(item.permissionKey)) {
        return null
      }
      
      return item
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
}

export default async function TradingAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const navConfig = getAdminNavConfig("TRADING")
  const mainItems = filterNavItemsByPermissions(navConfig.mainItems, keys)
  const structureItems = filterNavItemsByPermissions(navConfig.structureItems, keys)

  return (
    <AdminShell
      title={TRADING_COMPANY_NAME}
      subtitle="Administration"
      switchToLabel="Aller à AMEN"
      switchToHref="/admin/amen"
      navItems={mainItems}
      structureItems={structureItems}
      theme="trading"
    >
      {children}
    </AdminShell>
  )
}



