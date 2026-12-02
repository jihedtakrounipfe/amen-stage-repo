"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ArrowLeft,
  ExternalLink,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Package,
  FolderTree,
  Inbox,
  ShoppingBag,
} from "lucide-react"
import { LogoutButton } from "@/app/admin/_components/LogoutButton"
import { ThemeToggle } from "@/app/admin/_components/ThemeToggle"
import { cn } from "@/lib/utils"

const SHARED_NAV = [
  { href: "/admin/gros/annonces", label: "Annonces", icon: Megaphone },
  { href: "/admin/gros/categories", label: "Catégories", icon: FolderTree },
]

const GROS_NAV = [
  { href: "/admin/gros", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/gros/produits", label: "Produits gros", icon: Package },
  { href: "/admin/gros/demandes", label: "Demandes devis", icon: Inbox },
]

const DETAIL_NAV = [
  { href: "/admin/gros/detail", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/gros/detail/produits", label: "Produits détail", icon: ShoppingBag },
  { href: "/admin/gros/detail/avis", label: "Avis clients", icon: MessageSquare },
  { href: "/admin/gros/detail/commandes", label: "Commandes panier", icon: Inbox },
]

const PAGE_TITLES: Record<string, string> = {
  "/admin/gros": "Tableau de bord gros",
  "/admin/gros/produits": "Produits gros",
  "/admin/gros/produits/new": "Nouveau produit gros",
  "/admin/gros/categories": "Catégories",
  "/admin/gros/annonces": "Annonces accueil",
  "/admin/gros/demandes": "Demandes de devis",
  "/admin/gros/detail": "Tableau de bord détail",
  "/admin/gros/detail/produits": "Produits détail",
  "/admin/gros/detail/produits/new": "Nouveau produit détail",
  "/admin/gros/detail/avis": "Avis clients",
  "/admin/gros/detail/commandes": "Commandes panier",
}

function pageTitle(pathname: string) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  if (pathname.startsWith("/admin/gros/produits/")) return "Modifier produit gros"
  if (pathname.startsWith("/admin/gros/detail/produits/")) return "Modifier produit détail"
  return "Amen Shop"
}

function NavLink({
  item,
  pathname,
}: {
  item: { href: string; label: string; icon: typeof Package; exact?: boolean }
  pathname: string
}) {
  const active = item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`)
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
        active
          ? "bg-[#fd5300] text-white shadow-sm shadow-[#fd5300]/30"
          : "text-white/65 hover:bg-white/8 hover:text-white",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {item.label}
    </Link>
  )
}

export function GrosAdminChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isDetail = pathname.startsWith("/admin/gros/detail")
  const isShared =
    pathname.startsWith("/admin/gros/annonces") || pathname.startsWith("/admin/gros/categories")
  const sectionLabel = isShared ? "Boutique" : isDetail ? "Vente au détail" : "Vente en gros"

  return (
    <div className="shop-admin min-h-screen bg-slate-50 md:flex">
      <aside className="border-b border-white/10 bg-[#020d1e] text-white md:flex md:min-h-screen md:w-72 md:flex-col md:border-b-0 md:border-r md:border-white/10">
        <div className="border-b border-white/10 px-5 py-5">
          <Link href="/shop" target="_blank" className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/shop/logo/logo-amen-dark.png?v=7"
              alt="Amen Shop"
              width={1297}
              height={614}
              className="h-9 w-auto max-w-[10.5rem] object-contain object-center sm:h-10 sm:max-w-[11.5rem]"
            />
          </Link>
          <p className="mt-3 text-center text-[9px] uppercase tracking-[0.28em] text-white/40">
            Administration catalogue
          </p>
        </div>
        <nav className="flex-1 space-y-6 px-3 py-6">
          <div>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/35">
              Boutique
            </p>
            <div className="space-y-0.5">
              {SHARED_NAV.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/35">
              Vente en gros
            </p>
            <div className="space-y-0.5">
              {GROS_NAV.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/35">
              Vente au détail
            </p>
            <div className="space-y-0.5">
              {DETAIL_NAV.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </div>
          </div>
        </nav>
        <div className="space-y-0.5 border-t border-white/10 px-3 py-4">
          <Link
            href="/shop"
            target="_blank"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/55 transition hover:bg-white/8 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" />
            Voir le site
          </Link>
          <Link
            href="/admin"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/55 transition hover:bg-white/8 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Activités
          </Link>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">{sectionLabel}</p>
              <p className="truncate text-lg font-semibold text-[#020d1e]">{pageTitle(pathname)}</p>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <LogoutButton />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}
