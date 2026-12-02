"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { AdminSidebar } from "./AdminSidebar"
import type { AdminNavItem } from "./nav"
import { LogoutButton } from "./LogoutButton"
import { ThemeToggle } from "./ThemeToggle"
import { Breadcrumbs } from "./Breadcrumbs"
import { NotificationDropdown } from "./NotificationDropdown"
import { ArrowLeft, ArrowRight } from "lucide-react"

export function AdminShellClient({
  title,
  subtitle,
  switchToLabel,
  switchToHref,
  navItems,
  structureItems,
  children,
  theme = "default",
  notifications = [],
  unreadCount = 0,
}: {
  title: string
  subtitle?: string
  switchToLabel?: string
  switchToHref?: string
  navItems: AdminNavItem[]
  structureItems?: AdminNavItem[]
  children: React.ReactNode
  theme?: "default" | "trading" | "amen"
  notifications?: any[]
  unreadCount?: number
}) {
  const pathname = usePathname()
  const isTrading = theme === "trading"
  const isAmen = theme === "amen"
  const isDocumentsPage = pathname.startsWith("/admin/trading/documents")

  return (
    <div
      className={cn(
        "min-h-screen md:flex relative overflow-hidden",
        isTrading && "trading-admin",
        isAmen && "amen-admin",
        isTrading
          ? "bg-gradient-to-br from-[#F8F9FF] via-[#F5F7FF] to-[#F8F9FF] dark:from-[#0F1419] dark:via-[#1A1F26] dark:to-[#0F1419]"
          : isAmen
            ? "bg-gradient-to-br from-[#F8FAFF] via-[#F0F4FF] to-[#F8FAFF] dark:from-[#0F1117] dark:via-[#181B23] dark:to-[#0F1117]"
            : "bg-gradient-to-br from-slate-50 via-purple-50/30 to-indigo-50/20 dark:from-slate-900 dark:via-slate-800/50 dark:to-slate-900",
      )}
    >
      {/* Decorative background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {isTrading ? (
          <>
            <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-gradient-to-br from-trading-primary/8 via-transparent to-transparent rounded-full blur-3xl"></div>
            <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-gradient-to-tr from-trading-primary/8 via-transparent to-transparent rounded-full blur-3xl"></div>
          </>
        ) : isAmen ? (
          <>
            <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-gradient-to-br from-amen-primary/8 via-transparent to-transparent rounded-full blur-3xl"></div>
            <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-gradient-to-tr from-amen-primary/8 via-transparent to-transparent rounded-full blur-3xl"></div>
          </>
        ) : (
          <>
            <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-gradient-to-br from-purple-200/20 via-pink-200/15 to-transparent dark:from-purple-900/20 dark:via-pink-900/15 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-gradient-to-tr from-blue-200/20 via-indigo-200/15 to-transparent dark:from-blue-900/20 dark:via-indigo-900/15 rounded-full blur-3xl"></div>
          </>
        )}
      </div>

      <AdminSidebar title={title} items={navItems} structureItems={structureItems} theme={theme} />
      <div className="flex-1 flex flex-col relative">
        <header className={`sticky top-0 z-10 border-b backdrop-blur-xl shadow-sm ${
          isTrading
            ? "bg-white/80 dark:bg-[#1E2329]/80 border-[rgba(46,58,95,0.15)] dark:border-[rgba(62,78,111,0.25)]"
            : isAmen
            ? "bg-white/80 dark:bg-[#1E1F2E]/80 border-[rgba(79,70,229,0.15)] dark:border-[rgba(79,70,229,0.25)]"
            : "bg-white/75 dark:bg-slate-900/75 border-purple-200/40 dark:border-slate-700/50"
        }`}>
          <div className="mx-auto flex w-full items-center justify-between gap-4 px-4 py-4 md:px-6">
            <div className="flex items-center gap-3">
              <Link href="/admin">
                <button
                  type="button"
                  className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                    isTrading
                      ? "text-[rgba(10,14,26,0.75)] dark:text-[rgba(248,249,255,0.75)] hover:text-[#3E4E6F] dark:hover:text-[#5A6A8F] hover:bg-[rgba(46,58,95,0.04)] dark:hover:bg-[rgba(62,78,111,0.15)]"
                      : isAmen
                      ? "text-[#334155] dark:text-[rgba(248,250,255,0.75)] hover:text-[#4F46E5] dark:hover:text-[#6366F1] hover:bg-[#F8FAFF] dark:hover:bg-[rgba(79,70,229,0.15)]"
                      : "text-slate-600 dark:text-slate-300 hover:text-purple-700 dark:hover:text-purple-400 hover:bg-purple-50/50 dark:hover:bg-purple-900/20"
                  }`}
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Retour</span>
                </button>
              </Link>
              <div className={`h-6 w-px ${
                isTrading 
                  ? "bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.25)]" 
                  : isAmen 
                  ? "bg-[#E0E7FF] dark:bg-[rgba(79,70,229,0.25)]" 
                  : "bg-purple-200/50 dark:bg-purple-700/50"
              }`}></div>
              <div>
                <div className={`text-base font-semibold ${
                  isTrading
                    ? "text-[#000000] dark:text-[#F8F9FF]"
                    : isAmen
                    ? "text-[#0F172A] dark:text-[#F8FAFF]"
                    : "bg-gradient-to-r from-slate-800 to-purple-700 dark:from-slate-200 dark:to-purple-400 bg-clip-text text-transparent"
                }`}>
                  {title}
                </div>
                {subtitle ? (
                  <div className={`text-xs font-medium mt-0.5 ${
                    isTrading 
                      ? "text-[rgba(10,14,26,0.75)] dark:text-[rgba(248,249,255,0.75)]" 
                      : isAmen 
                      ? "text-[#334155] dark:text-[rgba(248,250,255,0.75)]" 
                      : "text-slate-500 dark:text-slate-400"
                  }`}>{subtitle}</div>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <NotificationDropdown theme={theme} notifications={notifications} unreadCount={unreadCount} />
              <ThemeToggle />
              {switchToLabel && switchToHref && (
                <Link href={switchToHref}>
                  <button
                    type="button"
                    className={`group/btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 ${
                      isTrading
                        ? "bg-gradient-to-r from-trading-primary via-trading-primary-dark to-trading-primary-light hover:from-trading-primary-dark hover:via-trading-primary hover:to-trading-primary-light shadow-trading-primary/25 hover:shadow-trading-primary/35"
                        : isAmen
                        ? "bg-gradient-to-r from-amen-primary via-amen-primary-dark to-amen-primary-light hover:from-amen-primary-dark hover:via-amen-primary hover:to-amen-primary-light shadow-amen-primary/25 hover:shadow-amen-primary/35"
                        : "bg-gradient-to-r from-trading-primary via-trading-primary-dark to-trading-primary-light hover:from-trading-primary-dark hover:via-trading-primary hover:to-trading-primary-light shadow-trading-primary/25 hover:shadow-trading-primary/35"
                    }`}
                  >
                    {switchToLabel}
                    <ArrowRight className="h-4 w-4 group-hover/btn:translate-x-1 transition-transform duration-300" />
                  </button>
                </Link>
              )}
              <LogoutButton />
            </div>
          </div>
        </header>

        <main className={cn(
          "flex-1 w-full relative",
          isDocumentsPage 
            ? "p-0" 
            : "mx-auto max-w-6xl p-4 md:p-6 lg:p-8"
        )}>
          {!isDocumentsPage && <Breadcrumbs />}
          {children}
        </main>
      </div>
    </div>
  )
}

