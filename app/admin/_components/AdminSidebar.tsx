"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import type { AdminNavItem } from "./nav"
import {
  Shield,
  ChevronDown,
  ChevronRight,
  Settings,
  Globe,
  FileText,
  Handshake,
  Package,
  TrendingUp,
  Receipt,
  FolderOpen,
  Files,
  ChevronLeft,
  Workflow,
  Users,
  CreditCard,
} from "lucide-react"
import { useState, useEffect } from "react"
import { AmenLogo } from "@/components/amen/logo"

function getMenuIcon(label: string) {
  const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    "CMS / Site Web": Globe,
    "Partenaires": Handshake,
    "Partenaires Logistiques": Handshake,
    "Clients": Users,
    "Workflows": Workflow,
    "Ventes": TrendingUp,
    "Facturation": Receipt,
    "Dépenses": CreditCard,
    "Dossiers": FolderOpen,
    "Drive": Files,
    "Paramètres": Settings,
    "Dashboard": Shield,
  }
  return iconMap[label] || Settings
}

function NavItem({ item, pathname, theme = "default", isCollapsed = false, mounted = false }: { item: AdminNavItem; pathname: string; theme?: "default" | "trading" | "amen"; isCollapsed?: boolean; mounted?: boolean }) {
  const isTrading = theme === "trading"
  const isAmen = theme === "amen"
  const [isOpen, setIsOpen] = useState(() => {
    if (item.children) {
      return item.children.some(
        (child) =>
          pathname === child.href ||
          (child.href && pathname.startsWith(child.href + "/"))
      )
    }
    return false
  })

  const hasActiveChild = item.children?.some(
    (child) =>
      pathname === child.href ||
      (child.href && pathname.startsWith(child.href + "/"))
  )

  if (item.children) {
    return (
      <div>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
            isCollapsed && "md:justify-center md:px-2",
            hasActiveChild
              ? isTrading
                ? "bg-[rgba(46,58,95,0.04)] dark:bg-[rgba(62,78,111,0.15)] text-[#3E4E6F] dark:text-[#5A6A8F]"
                : isAmen
                ? "bg-[#F8FAFF] dark:bg-[rgba(79,70,229,0.15)] text-[#4F46E5] dark:text-[#6366F1]"
                : "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300"
              : isTrading
              ? "text-[rgba(10,14,26,0.75)] dark:text-[rgba(248,249,255,0.75)] hover:bg-[rgba(46,58,95,0.04)] dark:hover:bg-[rgba(62,78,111,0.15)] hover:text-[#000000] dark:hover:text-[#F8F9FF]"
              : isAmen
              ? "text-[#334155] dark:text-[rgba(248,250,255,0.75)] hover:bg-[#F8FAFF] dark:hover:bg-[rgba(79,70,229,0.15)] hover:text-[#0F172A] dark:hover:text-[#F8FAFF]"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
          )}
          title={isCollapsed && mounted ? item.label : undefined}
        >
          <div className="flex items-center gap-2">
            {(() => {
              const Icon = getMenuIcon(item.label)
              return <Icon className="h-4 w-4 flex-shrink-0" />
            })()}
            <span className={cn(isCollapsed && mounted && "md:hidden")}>{item.label}</span>
          </div>
          <div className={cn(isCollapsed && mounted && "md:hidden")}>
            {isOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </div>
        </button>
        {isOpen && (
          <div className={`ml-4 mt-1 space-y-0.5 ${isCollapsed && mounted ? "md:hidden" : ""}`}>
            {(() => {
              // Trouver le meilleur match (le plus spécifique) pour éviter que plusieurs sous-menus soient actifs
              const normalizedPathname = pathname.replace(/\/$/, "")
              const sortedChildren = [...item.children].sort((a, b) => {
                const aLength = a.href?.length || 0
                const bLength = b.href?.length || 0
                return bLength - aLength // Trier du plus long au plus court
              })

              const bestMatch = sortedChildren.find((child) => {
                if (!child.href) return false
                const normalizedHref = child.href.replace(/\/$/, "")
                return normalizedPathname === normalizedHref || normalizedPathname.startsWith(normalizedHref + "/")
              })

              return item.children.map((child) => {
                // Seul le meilleur match est actif
                const active = bestMatch?.href === child.href

                return (
                  <Link
                    key={child.href}
                    href={child.href || "#"}
                    className={cn(
                      "flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 relative",
                      active
                        ? isTrading
                          ? "bg-[rgba(46,58,95,0.08)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] font-semibold before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-6 before:bg-[#3E4E6F] dark:before:bg-[#5A6A8F] before:rounded-r-full"
                          : isAmen
                          ? "bg-[#F8FAFF] dark:bg-[rgba(79,70,229,0.2)] text-[#4F46E5] dark:text-[#6366F1] font-semibold before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-6 before:bg-[#4F46E5] dark:before:bg-[#6366F1] before:rounded-r-full"
                          : "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-semibold before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-6 before:bg-purple-600 dark:before:bg-purple-500 before:rounded-r-full"
                        : isTrading
                        ? "text-[rgba(10,14,26,0.7)] dark:text-[rgba(248,249,255,0.7)] hover:bg-[rgba(46,58,95,0.06)] dark:hover:bg-[rgba(62,78,111,0.12)] hover:text-[#000000] dark:hover:text-[#F8F9FF]"
                        : isAmen
                        ? "text-[#334155] dark:text-[rgba(248,250,255,0.7)] hover:bg-[#F8FAFF] dark:hover:bg-[rgba(79,70,229,0.12)] hover:text-[#0F172A] dark:hover:text-[#F8FAFF]"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                    )}
                  >
                    <span>{child.label}</span>
                  </Link>
                )
              })
            })()}
          </div>
        )}
      </div>
    )
  }

  // Pour le Dashboard, on veut uniquement un match exact (avec ou sans slash final)
  // Pour les autres pages, on accepte aussi les sous-pages
  const isDashboard = item.href === "/admin/trading" || item.href === "/admin/amen"
  const normalizedPathname = pathname.replace(/\/$/, "") // Enlever le slash final si présent
  const normalizedHref = item.href?.replace(/\/$/, "") || ""
  
  const active = isDashboard
    ? normalizedPathname === normalizedHref // Dashboard : match exact uniquement
    : normalizedPathname === normalizedHref || (normalizedHref && normalizedPathname.startsWith(normalizedHref + "/")) // Autres : match exact ou sous-pages

  const Icon = getMenuIcon(item.label)

  return (
    <Link
      href={item.href || "#"}
      className={cn(
        "group flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
        isCollapsed && "md:justify-center md:px-2",
        active
          ? isTrading
            ? "bg-[rgba(46,58,95,0.04)] dark:bg-[rgba(62,78,111,0.15)] text-[#3E4E6F] dark:text-[#5A6A8F] border-l-2 border-[#3E4E6F] dark:border-[#5A6A8F]"
            : isAmen
            ? "bg-[#F8FAFF] dark:bg-[rgba(79,70,229,0.15)] text-[#4F46E5] dark:text-[#6366F1] border-l-2 border-[#4F46E5] dark:border-[#6366F1]"
            : "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-l-2 border-purple-600 dark:border-purple-500"
          : isTrading
          ? "text-[rgba(10,14,26,0.75)] dark:text-[rgba(248,249,255,0.75)] hover:bg-[rgba(46,58,95,0.04)] dark:hover:bg-[rgba(62,78,111,0.15)] hover:text-[#000000] dark:hover:text-[#F8F9FF]"
          : isAmen
          ? "text-[#334155] dark:text-[rgba(248,250,255,0.75)] hover:bg-[#F8FAFF] dark:hover:bg-[rgba(79,70,229,0.15)] hover:text-[#0F172A] dark:hover:text-[#F8FAFF]"
          : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
      )}
      title={isCollapsed && mounted ? item.label : undefined}
    >
      <Icon className="h-4 w-4 flex-shrink-0" />
      <span className={cn("relative", isCollapsed && mounted && "md:hidden")}>{item.label}</span>
    </Link>
  )
}

export function AdminSidebar({
  title,
  items,
  structureItems,
  theme = "default",
}: {
  title: string
  items: AdminNavItem[]
  structureItems?: AdminNavItem[]
  theme?: "default" | "trading" | "amen"
}) {
  const pathname = usePathname()
  const isTrading = theme === "trading"
  const isAmen = theme === "amen"
  
  // Détecter si on est sur la page documents
  const isDocumentsPage = pathname.startsWith("/admin/trading/documents")
  
  // État pour gérer le collapse
  // Initialiser avec la même valeur côté serveur et client pour éviter l'erreur d'hydratation
  const [isCollapsed, setIsCollapsed] = useState(isDocumentsPage)
  const [mounted, setMounted] = useState(false)

  // Charger l'état depuis localStorage après le montage (uniquement côté client)
  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem("admin-sidebar-collapsed")
    if (saved !== null) {
      setIsCollapsed(saved === "true")
    } else if (isDocumentsPage) {
      setIsCollapsed(true)
      localStorage.setItem("admin-sidebar-collapsed", "true")
    }
  }, [isDocumentsPage])

  // Mettre à jour automatiquement si on change de page
  useEffect(() => {
    if (mounted && isDocumentsPage) {
      setIsCollapsed(true)
      localStorage.setItem("admin-sidebar-collapsed", "true")
    }
  }, [isDocumentsPage, mounted])

  // Sauvegarder l'état dans localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("admin-sidebar-collapsed", isCollapsed.toString())
    }
  }, [isCollapsed])

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed)
  }

  return (
    <aside className={cn(
      "w-full border-b md:min-h-screen md:border-b-0 md:border-r shadow-sm relative transition-all duration-300 flex flex-col",
      isCollapsed ? "md:w-16" : "md:w-64",
      isTrading
        ? "bg-white dark:bg-[#1E2329] border-[rgba(46,58,95,0.15)] dark:border-[rgba(62,78,111,0.25)]"
        : isAmen
        ? "bg-white dark:bg-[#1E1F2E] border-[rgba(79,70,229,0.15)] dark:border-[rgba(79,70,229,0.25)]"
        : "bg-white dark:bg-slate-900 border-slate-200/60 dark:border-slate-700/50"
    )}>
      {/* Sidebar header */}
      {isAmen ? (
        <div
          className={cn(
            "relative border-b border-[rgba(79,70,229,0.15)] dark:border-[rgba(79,70,229,0.25)] px-5 py-5 md:px-6 transition-all duration-300",
            isCollapsed && mounted && "md:px-3 md:py-4",
          )}
        >
          <button
            onClick={toggleCollapse}
            className={cn(
              "hidden md:flex absolute right-3 top-3 p-1.5 rounded-lg transition-colors",
              "hover:bg-[#F8FAFF] dark:hover:bg-[rgba(79,70,229,0.2)] text-[#334155] dark:text-[rgba(248,250,255,0.6)]",
            )}
            title={mounted ? (isCollapsed ? "Agrandir la sidebar" : "Réduire la sidebar") : undefined}
          >
            {mounted && isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>

          <div className={cn(isCollapsed && mounted && "md:hidden")}>
            <div className="flex justify-center px-2">
              <AmenLogo
                tone="auto"
                layout="full"
                className="[&_img]:h-10 [&_img]:w-auto [&_img]:max-w-[12rem] [&_img]:object-contain sm:[&_img]:h-11 sm:[&_img]:max-w-[13rem]"
              />
            </div>
            <p className="mt-3 text-center text-[9px] font-semibold uppercase tracking-[0.28em] text-slate-400 dark:text-slate-500">
              Administration FCR
            </p>
          </div>

          {isCollapsed && mounted ? (
            <div className="hidden md:flex md:justify-center">
              <AmenLogo tone="auto" layout="mark" className="[&_img]:h-8 [&_img]:w-auto" />
            </div>
          ) : null}
        </div>
      ) : (
      <div className={cn(
        "flex items-center gap-3 px-5 py-5 md:px-6 border-b transition-all duration-300",
        isCollapsed && "md:justify-center md:px-3",
        isTrading
          ? "border-[rgba(46,58,95,0.15)] dark:border-[rgba(62,78,111,0.25)]"
          : "border-slate-200/60 dark:border-slate-700/50"
      )}>
        <div className={`p-2 rounded-lg shadow-sm flex-shrink-0 ${
          isTrading
            ? "bg-gradient-to-br from-trading-primary to-trading-primary-dark"
            : "bg-gradient-to-br from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600"
        }`}>
          <Shield className="h-4 w-4 text-white" />
        </div>
        <div className={cn(
          "text-sm font-semibold tracking-tight transition-opacity duration-300",
          isCollapsed && mounted && "md:hidden",
          isTrading
            ? "text-[#000000] dark:text-[#F8F9FF]"
            : "text-slate-800 dark:text-slate-100"
        )}>
          {title}
        </div>
        <button
          onClick={toggleCollapse}
          className={cn(
            "hidden md:flex ml-auto p-1.5 rounded-lg transition-colors",
            isTrading
              ? "hover:bg-[rgba(46,58,95,0.08)] dark:hover:bg-[rgba(62,78,111,0.2)] text-[rgba(10,14,26,0.6)] dark:text-[rgba(248,249,255,0.6)]"
              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
          )}
          title={mounted ? (isCollapsed ? "Agrandir la sidebar" : "Réduire la sidebar") : undefined}
        >
          {mounted && isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>
      )}

      {/* Navigation principale */}
      <nav className="px-3 py-4 md:px-4 space-y-0.5 flex-1 overflow-y-auto">
        {items.map((item) => (
          <NavItem key={item.label} item={item} pathname={pathname} theme={theme} isCollapsed={isCollapsed} mounted={mounted} />
        ))}
      </nav>

      {/* Section Structure */}
      {structureItems && structureItems.length > 0 && (
        <>
          {/* Séparateur */}
          <div className={cn(
            "px-3 md:px-4 py-2 border-t",
            isTrading
              ? "border-[rgba(46,58,95,0.15)] dark:border-[rgba(62,78,111,0.25)]"
              : isAmen
              ? "border-[rgba(79,70,229,0.15)] dark:border-[rgba(79,70,229,0.25)]"
              : "border-slate-200/60 dark:border-slate-700/50"
          )}>
            <div className={cn(
              "text-xs font-semibold uppercase tracking-wider transition-opacity duration-300",
              isCollapsed && mounted && "md:hidden md:opacity-0",
              isTrading
                ? "text-[rgba(10,14,26,0.5)] dark:text-[rgba(248,249,255,0.5)]"
                : isAmen
                ? "text-[#334155] dark:text-[rgba(248,250,255,0.5)]"
                : "text-slate-500 dark:text-slate-400"
            )}>
              {!isCollapsed || !mounted ? "Structure" : ""}
            </div>
          </div>
          {/* Navigation Structure */}
          <nav className="px-3 py-4 md:px-4 space-y-0.5">
            {structureItems.map((item) => (
              <NavItem key={item.label} item={item} pathname={pathname} theme={theme} isCollapsed={isCollapsed} mounted={mounted} />
            ))}
          </nav>
        </>
      )}
    </aside>
  )
}



