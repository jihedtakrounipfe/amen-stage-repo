"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft, ClipboardList, ExternalLink, Flag, LayoutDashboard, Megaphone, Package, Tags } from "lucide-react"
import { LogoutButton } from "@/app/admin/_components/LogoutButton"
import { ThemeToggle } from "@/app/admin/_components/ThemeToggle"
import { cn } from "@/lib/utils"
import { getTritonisShopSiteUrl } from "@/lib/tritonis-shop"

const NAV = [
  { href: "/admin/tritonis-shop", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/tritonis-shop/annonces", label: "Annonces", icon: Megaphone },
  { href: "/admin/tritonis-shop/produits", label: "Produits", icon: Package },
  { href: "/admin/tritonis-shop/categories", label: "Catégories", icon: Tags },
  { href: "/admin/tritonis-shop/commandes", label: "Commandes", icon: ClipboardList },
  { href: "/admin/tritonis-shop/signalements", label: "Signalements", icon: Flag },
]

export function TritonisShopAdminChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const siteUrl = getTritonisShopSiteUrl()

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 md:px-6">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="text-slate-500 hover:text-slate-800 dark:hover:text-white">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#f05a28]">
                Tritonis Shop
              </p>
              <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Back-office</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              <ExternalLink className="h-4 w-4" />
              Site public
            </a>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 md:grid-cols-[220px_1fr] md:px-6">
        <aside className="rounded-xl border border-slate-200 bg-[#0f1c28] p-3 dark:border-slate-800">
          <nav className="space-y-1">
            {NAV.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-[#f05a28] text-white shadow-sm"
                      : "text-white/70 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}
