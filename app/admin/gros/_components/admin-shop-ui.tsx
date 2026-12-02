import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

export function AdminPageHeader({
  section,
  title,
  description,
  action,
}: {
  section: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">{section}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#020d1e] md:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function AdminPrimaryButton({
  href,
  children,
  className,
}: {
  href: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg bg-[#fd5300] px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#fd5300]/20 transition hover:bg-[#e04800]",
        className,
      )}
    >
      {children}
    </Link>
  )
}

export function AdminStatCard({
  title,
  value,
  href,
  icon: Icon,
  hint,
}: {
  title: string
  value: string
  href: string
  icon: LucideIcon
  hint?: string
}) {
  return (
    <Link
      href={href}
      className="group rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-[#fd5300]/35 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="rounded-lg bg-[#fd5300]/8 p-2 text-[#fd5300] transition group-hover:bg-[#fd5300]/12">
          <Icon className="h-5 w-5" />
        </div>
        <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-[#fd5300]" />
      </div>
      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">{title}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-[#020d1e]">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </Link>
  )
}

export function AdminQuickAction({
  href,
  label,
  icon: Icon,
}: {
  href: string
  label: string
  icon: LucideIcon
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 text-sm font-medium text-[#020d1e] shadow-sm transition hover:border-[#fd5300]/35 hover:bg-[#fd5300]/[0.03]"
    >
      <span className="rounded-md bg-slate-100 p-1.5 text-slate-600">
        <Icon className="h-4 w-4" />
      </span>
      {label}
    </Link>
  )
}

export function AdminPanel({
  title,
  action,
  children,
  className,
}: {
  title?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("rounded-xl border border-slate-200/80 bg-white shadow-sm", className)}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-[#020d1e]">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function AdminEmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  )
}
