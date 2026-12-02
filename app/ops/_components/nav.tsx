"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { signOut } from "next-auth/react"
import {
  BarChart3,
  Banknote,
  BookOpen,
  Car,
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  KeyRound,
  Map,
  Menu,
  Package,
  Receipt,
  Route,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Sun,
  Target,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
  type LucideIcon,
  FileSpreadsheet,
  Sparkles,
  ClipboardCheck,
} from "lucide-react"

export type NavIcon =
  | "dashboard"
  | "day"
  | "sell"
  | "truck"
  | "route"
  | "store"
  | "users"
  | "wallet"
  | "receipt"
  | "target"
  | "chart"
  | "map"
  | "package"
  | "bag"
  | "cash"
  | "book"
  | "scale"
  | "hr"
  | "user-cog"
  | "shield"
  | "car"
  | "globe"
  | "settings"
  | "import"
  | "brain"
  | "clipboard"

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  day: Sun,
  sell: ShoppingCart,
  truck: Truck,
  route: Route,
  store: Store,
  users: Users,
  wallet: Wallet,
  receipt: Receipt,
  target: Target,
  chart: BarChart3,
  map: Map,
  package: Package,
  bag: ShoppingBag,
  cash: Banknote,
  book: BookOpen,
  scale: Scale,
  hr: UserCog,
  "user-cog": UserCog,
  shield: ShieldCheck,
  car: Car,
  globe: Globe,
  settings: Settings,
  import: FileSpreadsheet,
  brain: Sparkles,
  clipboard: ClipboardCheck,
}

export type NavLink = { href: string; label: string; short: string; icon: NavIcon; hint?: string }
export type NavGroup = { title: string; icon: NavIcon; items: NavLink[] }

function pathOf(href: string) {
  if (href === "/ops") return "/"
  if (href.startsWith("/ops/")) return href.slice(4)
  return href
}

function useActive() {
  const pathname = usePathname() || "/"
  const current = pathOf(pathname)
  return (href: string) => {
    const target = pathOf(href)
    if (target === "/") return current === "/"
    return current === target || current.startsWith(`${target}/`)
  }
}

function Brand({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-sm font-bold text-white shadow-md shadow-violet-500/30">
        A
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold text-slate-900">Amen Global</span>
        <span className="block text-[11px] text-slate-500">Vente & distribution</span>
      </span>
    </Link>
  )
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U"
}

function DesktopMenu({ group, active }: { group: NavGroup; active: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const isActive = useActive()
  const pathname = usePathname()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  // Un seul lien : pas de menu, lien direct.
  if (group.items.length === 1) {
    const link = group.items[0]
    return (
      <Link
        href={link.href}
        className={`inline-flex h-10 items-center rounded-xl px-3.5 text-sm font-semibold transition ${
          active ? "bg-violet-50 text-violet-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        {link.label}
      </Link>
    )
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition ${
          active || open ? "bg-violet-50 text-violet-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        {group.title}
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-50 mt-2 w-80 rounded-2xl bg-white p-2 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/[0.08] animate-in fade-in slide-in-from-top-1">
          {group.items.map((link) => {
            const Icon = ICONS[link.icon]
            const current = isActive(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-start gap-3 rounded-xl p-2.5 transition ${current ? "bg-violet-50" : "hover:bg-slate-50"}`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    current ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${current ? "text-violet-700" : "text-slate-900"}`}>{link.label}</span>
                  {link.hint ? <span className="mt-0.5 block text-xs leading-5 text-slate-500">{link.hint}</span> : null}
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function UserMenu({ userName, userRole, accountHref }: { userName: string; userRole: string; accountHref: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2.5 rounded-xl py-1.5 pl-1.5 pr-2.5 transition hover:bg-slate-100"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-xs font-semibold text-white">
          {initialsOf(userName)}
        </span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block max-w-[140px] truncate text-sm font-semibold text-slate-900">{userName}</span>
          <span className="block text-[11px] text-slate-500">{userRole}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl bg-white p-2 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/[0.08]">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-slate-900">{userName}</p>
            <p className="text-xs text-slate-500">{userRole}</p>
          </div>
          <Link
            href={accountHref}
            onClick={() => setOpen(false)}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <KeyRound className="h-4 w-4" /> Mon mot de passe
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" /> Se déconnecter
          </button>
        </div>
      ) : null}
    </div>
  )
}

/** Barre du haut sur ordinateur : un menu déroulant par métier. */
export function OpsTopNav({
  groups,
  homeHref,
  userName,
  userRole,
  accountHref,
}: {
  groups: NavGroup[]
  homeHref: string
  userName: string
  userRole: string
  accountHref: string
}) {
  const isActive = useActive()
  return (
    <header className="ops-chrome sticky top-0 z-40 hidden border-b border-slate-200/80 bg-white/85 backdrop-blur-xl lg:block">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-6 px-6 xl:px-8">
        <Brand href={homeHref} />
        <nav className="flex flex-1 items-center gap-1">
          {groups.map((group) => (
            <DesktopMenu key={group.title} group={group} active={group.items.some((item) => isActive(item.href))} />
          ))}
        </nav>
        <UserMenu userName={userName} userRole={userRole} accountHref={accountHref} />
      </div>
    </header>
  )
}

/** Téléphone : en-tête, barre d'onglets en bas et menu plein écran en accordéon. */
export function OpsMobileBar({
  primary,
  groups,
  homeHref,
  userName,
  userRole,
  accountHref,
}: {
  primary: NavLink[]
  groups: NavGroup[]
  homeHref: string
  userName: string
  userRole: string
  accountHref: string
}) {
  const [open, setOpen] = useState(false)
  const isActive = useActive()
  const pathname = usePathname()
  const activeGroup = groups.find((group) => group.items.some((item) => isActive(item.href)))?.title
  const [expanded, setExpanded] = useState<string | null>(activeGroup ?? groups[0]?.title ?? null)

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [open])

  return (
    <>
      <header className="ops-chrome sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <Brand href={homeHref} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-xs font-semibold text-white"
          aria-label="Ouvrir le menu"
        >
          {initialsOf(userName)}
        </button>
      </header>

      <nav className="ops-chrome fixed inset-x-3 bottom-3 z-40 rounded-2xl bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-lg shadow-slate-900/10 ring-1 ring-slate-900/[0.08] backdrop-blur-xl lg:hidden">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${primary.length + 1}, minmax(0, 1fr))` }}>
          {primary.map((link) => {
            const Icon = ICONS[link.icon]
            const active = isActive(link.href)
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                    active ? "text-violet-600" : "text-slate-500"
                  }`}
                >
                  <span className={`flex h-8 w-12 items-center justify-center rounded-full transition ${active ? "bg-violet-100" : ""}`}>
                    <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
                  </span>
                  {link.short}
                </Link>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex min-h-[60px] w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-500"
            >
              <span className="flex h-8 w-12 items-center justify-center rounded-full">
                <Menu className="h-5 w-5" />
              </span>
              Menu
            </button>
          </li>
        </ul>
      </nav>

      {open ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 lg:hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
            <Brand href={homeHref} />
            <button type="button" onClick={() => setOpen(false)} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer le menu">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
            <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-900/[0.06]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-sm font-semibold text-white">
                {initialsOf(userName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{userName}</p>
                <p className="text-xs text-slate-500">{userRole}</p>
              </div>
            </div>
            <div className="space-y-2">
              {groups.map((group) => {
                const GroupIcon = ICONS[group.icon]
                const isOpen = expanded === group.title
                return (
                  <div key={group.title} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-900/[0.06]">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : group.title)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                        <GroupIcon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="flex-1 text-[15px] font-semibold text-slate-900">{group.title}</span>
                      <ChevronDown className={`h-5 w-5 text-slate-400 transition ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen ? (
                      <div className="border-t border-slate-100 p-2">
                        {group.items.map((link) => {
                          const Icon = ICONS[link.icon]
                          const current = isActive(link.href)
                          return (
                            <Link
                              key={link.href}
                              href={link.href}
                              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                                current ? "bg-violet-50 text-violet-700" : "text-slate-700 active:bg-slate-100"
                              }`}
                            >
                              <Icon className={`h-[18px] w-[18px] ${current ? "text-violet-600" : "text-slate-400"}`} />
                              {link.label}
                            </Link>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
            <Link
              href={accountHref}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-slate-700 ring-1 ring-slate-900/[0.06]"
            >
              <KeyRound className="h-4 w-4" /> Mon mot de passe
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-rose-600 ring-1 ring-slate-900/[0.06]"
            >
              <LogOut className="h-4 w-4" /> Se déconnecter
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
