import Link from "next/link"
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Box,
  CalendarClock,
  CheckCircle2,
  Coins,
  CreditCard,
  FileText,
  Gauge,
  MapPin,
  Package,
  PiggyBank,
  Receipt,
  ShoppingCart,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { avatarColor, initials } from "@/lib/ops/theme"

/** Icônes utilisables depuis les pages serveur (on passe une clé, pas un composant). */
export const UI_ICONS = {
  alert: AlertTriangle,
  bank: Banknote,
  chart: BarChart3,
  box: Box,
  calendar: CalendarClock,
  check: CheckCircle2,
  coins: Coins,
  card: CreditCard,
  file: FileText,
  gauge: Gauge,
  pin: MapPin,
  package: Package,
  piggy: PiggyBank,
  receipt: Receipt,
  cart: ShoppingCart,
  sparkles: Sparkles,
  store: Store,
  target: Target,
  trend: TrendingUp,
  truck: Truck,
  users: Users,
  wallet: Wallet,
} satisfies Record<string, LucideIcon>

export type UiIcon = keyof typeof UI_ICONS
export type UiTone = "violet" | "emerald" | "amber" | "sky" | "rose" | "slate"

const TONE_CHIP: Record<UiTone, string> = {
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
}

const ROTATION: UiTone[] = ["violet", "emerald", "amber", "sky"]

export function OpsIconChip({ icon, tone = "violet", size = "md" }: { icon: UiIcon; tone?: UiTone; size?: "sm" | "md" | "lg" }) {
  const Icon = UI_ICONS[icon]
  const dim = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10"
  const iconDim = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5"
  return (
    <span className={`inline-flex ${dim} shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${TONE_CHIP[tone]}`}>
      <Icon className={iconDim} strokeWidth={2} />
    </span>
  )
}

export function OpsAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const dim = size === "sm" ? "h-8 w-8 text-[10px]" : size === "lg" ? "h-12 w-12 text-sm" : "h-10 w-10 text-xs"
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white ${dim}`}
      style={{ backgroundColor: avatarColor(name) }}
      title={name}
    >
      {initials(name)}
    </span>
  )
}

export function OpsProgressBar({
  valueBp,
  tone = "accent",
}: {
  valueBp: number
  tone?: "accent" | "good" | "warn" | "danger"
}) {
  const pct = Math.max(0, Math.min(100, valueBp / 100))
  const color =
    tone === "good"
      ? "bg-emerald-500"
      : tone === "warn"
        ? "bg-amber-500"
        : tone === "danger"
          ? "bg-rose-500"
          : "bg-gradient-to-r from-violet-500 to-fuchsia-500"
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function OpsPageHeader({
  eyebrow,
  title,
  description,
  actions,
  icon,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: React.ReactNode
  icon?: UiIcon
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        {icon ? (
          <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-lg shadow-violet-500/25 sm:inline-flex">
            {(() => {
              const Icon = UI_ICONS[icon]
              return <Icon className="h-6 w-6" />
            })()}
          </span>
        ) : null}
        <div className="min-w-0">
          {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-600">{eyebrow}</p> : null}
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
          {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function OpsCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.06] ${className}`}>
      {children}
    </div>
  )
}

export function OpsPanel({
  title,
  description,
  children,
  id,
  actions,
  icon,
  tone = "violet",
  flush,
}: {
  title: string
  description?: string
  children: React.ReactNode
  id?: string
  actions?: React.ReactNode
  icon?: UiIcon
  tone?: UiTone
  /** Contenu collé aux bords (tableaux, listes). */
  flush?: boolean
}) {
  return (
    <section id={id} className="min-w-0 scroll-mt-24 rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.06]">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-0 items-start gap-3">
          {icon ? <OpsIconChip icon={icon} tone={tone} size="sm" /> : null}
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
            {description ? <p className="mt-0.5 text-sm leading-6 text-slate-500">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className={flush ? "mt-4" : "p-5"}>{children}</div>
    </section>
  )
}

export function OpsEmptyState({
  title,
  text,
  href,
  cta,
  icon = "sparkles",
}: {
  title: string
  text: string
  href?: string
  cta?: string
  icon?: UiIcon
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <OpsIconChip icon={icon} tone="violet" size="lg" />
      <p className="mt-4 text-base font-semibold text-slate-900">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">{text}</p>
      {href && cta ? (
        <Link href={href} className={`${buttonClass("primary")} mt-5`}>
          {cta}
        </Link>
      ) : null}
    </div>
  )
}

export function OpsBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode
  tone?: "neutral" | "good" | "warn" | "danger" | "accent" | "info"
}) {
  const toneClass =
    tone === "good"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
      : tone === "warn"
        ? "bg-amber-50 text-amber-800 ring-amber-600/20"
        : tone === "danger"
          ? "bg-rose-50 text-rose-700 ring-rose-600/15"
          : tone === "accent"
            ? "bg-violet-600 text-white ring-violet-600"
            : tone === "info"
              ? "bg-sky-50 text-sky-700 ring-sky-600/15"
              : "bg-slate-100 text-slate-600 ring-slate-500/10"
  const dot =
    tone === "good" ? "bg-emerald-500" : tone === "warn" ? "bg-amber-500" : tone === "danger" ? "bg-rose-500" : tone === "info" ? "bg-sky-500" : null
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${toneClass}`}>
      {dot ? <span className={`h-1.5 w-1.5 rounded-full ${dot}`} /> : null}
      {children}
    </span>
  )
}

export function OpsStatStrip({
  items,
}: {
  items: Array<{ label: string; value: string; hint?: string; icon?: UiIcon; tone?: UiTone; href?: string }>
}) {
  const cols =
    items.length >= 4 ? "grid-cols-2 xl:grid-cols-4" : items.length === 3 ? "grid-cols-2 sm:grid-cols-3" : items.length === 2 ? "grid-cols-2" : "grid-cols-1"
  const fallbackIcons: UiIcon[] = ["chart", "trend", "wallet", "users"]
  return (
    <div className={`grid gap-3 ${cols}`}>
      {items.map((item, index) => {
        const tone = item.tone ?? ROTATION[index % ROTATION.length]
        const body = (
          <>
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-medium leading-5 text-slate-500 sm:text-[13px]">{item.label}</p>
              <span className="hidden sm:block">
                <OpsIconChip icon={item.icon ?? fallbackIcons[index % fallbackIcons.length]} tone={tone} size="sm" />
              </span>
            </div>
            <p className="mt-1.5 text-lg font-bold tabular-nums tracking-tight text-slate-900 sm:mt-2 sm:text-2xl">{item.value}</p>
            {item.hint ? <p className="mt-1 text-xs leading-5 text-slate-500">{item.hint}</p> : null}
          </>
        )
        const cls =
          "group relative block min-w-0 rounded-2xl bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.06] transition sm:p-5"
        return item.href ? (
          <Link key={item.label} href={item.href} className={`${cls} hover:ring-violet-300`}>
            {body}
            <ArrowUpRight className="absolute bottom-4 right-4 h-4 w-4 text-slate-300 transition group-hover:text-violet-500" />
          </Link>
        ) : (
          <article key={item.label} className={cls}>
            {body}
          </article>
        )
      })}
    </div>
  )
}

/** Classes de bouton partagées (liens et boutons). */
export function buttonClass(variant: "primary" | "secondary" | "ghost" | "danger" = "secondary", size: "md" | "sm" = "md") {
  const base =
    size === "sm"
      ? "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition"
      : "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition"
  const look =
    variant === "primary"
      ? "bg-violet-600 text-white shadow-sm shadow-violet-600/20 hover:bg-violet-700"
      : variant === "danger"
        ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100"
        : variant === "ghost"
          ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 hover:text-slate-900"
  return `${base} ${look} disabled:opacity-60`
}

export function OpsLinkButton({
  href,
  children,
  variant = "secondary",
  size = "md",
}: {
  href: string
  children: React.ReactNode
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: "md" | "sm"
}) {
  return (
    <Link href={href} className={buttonClass(variant, size)}>
      {children}
    </Link>
  )
}

/** Onglets de navigation par lien (filtres d'une page). */
export function OpsTabs({ tabs }: { tabs: Array<{ href: string; label: string; active: boolean; count?: number }> }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition ${
              tab.active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
            {tab.count != null ? (
              <span className={`rounded-full px-1.5 text-[11px] ${tab.active ? "bg-violet-100 text-violet-700" : "bg-slate-200 text-slate-600"}`}>
                {tab.count}
              </span>
            ) : null}
          </Link>
        ))}
      </div>
    </div>
  )
}

/** Liste clé / valeur compacte. */
export function OpsKeyValues({ items }: { items: Array<{ label: string; value: React.ReactNode }> }) {
  return (
    <dl className="divide-y divide-slate-100">
      {items.map((item) => (
        <div key={item.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
          <dt className="text-slate-500">{item.label}</dt>
          <dd className="text-right font-semibold tabular-nums text-slate-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
