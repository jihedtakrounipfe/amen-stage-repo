"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft, ExternalLink, LayoutGrid, Plus, Tags } from "lucide-react"
import { LogoutButton } from "@/app/admin/_components/LogoutButton"
import { ThemeToggle } from "@/app/admin/_components/ThemeToggle"
import { NotificationDropdown } from "@/app/admin/_components/NotificationDropdown"
import { cn } from "@/lib/utils"

const MARK_DARK = "/cars/logo/logo-mark-dark.png?v=3"

type NavKey = "catalog" | "new" | "brands"

const PAGE_TITLES: Record<string, string> = {
  "/admin/cars": "Catalogue occasions",
  "/admin/cars/new": "Nouvelle fiche",
  "/admin/cars/brands": "Marques & modèles",
}

function pageTitle(pathname: string) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  if (pathname.startsWith("/admin/cars/") && pathname !== "/admin/cars/new") return "Modifier fiche"
  return "Amen Cars"
}

function activeNav(pathname: string): NavKey {
  if (pathname.startsWith("/admin/cars/new")) return "new"
  if (pathname.startsWith("/admin/cars/brands")) return "brands"
  return "catalog"
}

export function CarsAdminChrome({
  canCreate,
  children,
  notifications = [],
  unreadCount = 0,
}: {
  canCreate: boolean
  children: React.ReactNode
  notifications?: any[]
  unreadCount?: number
}) {
  const pathname = usePathname()
  const active = activeNav(pathname)
  const title = pageTitle(pathname)

  return (
    <div className="cars-admin min-h-screen md:flex">
      <aside className="border-b border-white/10 bg-[#0A0A0A] text-white md:flex md:min-h-screen md:w-72 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
          <img src={MARK_DARK} alt="" width={120} height={90} className="h-9 w-auto object-contain" />
          <span className="h-8 w-px bg-[#E31B23]" />
          <div className="leading-none">
            <p className="font-display text-xl tracking-[0.04em]">Amen Cars</p>
            <p className="mt-1.5 text-[9px] font-medium uppercase tracking-[0.28em] text-white/45">
              Administration
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-6">
          <Link
            href="/admin/cars"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
              active === "catalog"
                ? "bg-white/10 text-white"
                : "text-white/60 hover:bg-white/5 hover:text-white",
            )}
          >
            <LayoutGrid className="h-4 w-4" />
            Catalogue
          </Link>
          <Link
            href="/admin/cars/brands"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
              active === "brands"
                ? "bg-white/10 text-white"
                : "text-white/60 hover:bg-white/5 hover:text-white",
            )}
          >
            <Tags className="h-4 w-4" />
            Marques & modèles
          </Link>
          {canCreate ? (
            <Link
              href="/admin/cars/new"
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active === "new"
                  ? "bg-white/10 text-white"
                  : "text-white/60 hover:bg-white/5 hover:text-white",
              )}
            >
              <Plus className="h-4 w-4" />
              Nouvelle fiche
            </Link>
          ) : null}
        </nav>

        <div className="space-y-1 border-t border-white/10 px-3 py-4">
          <Link
            href="/cars"
            target="_blank"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/55 hover:bg-white/5 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" />
            Voir le site
          </Link>
          <Link
            href="/admin"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/55 hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Activités
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[var(--cars-line)] bg-white/85 px-4 py-3 backdrop-blur-xl dark:bg-black/70 md:px-8">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--cars-muted)]">
              Showroom virtuel
            </p>
            <p className="font-display text-lg text-[var(--cars-ink)]">{title}</p>
          </div>
          <div className="flex items-center gap-2">
            <NotificationDropdown
              theme="default"
              notifications={notifications}
              unreadCount={unreadCount}
            />
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  )
}
