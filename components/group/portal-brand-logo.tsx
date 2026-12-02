"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import type { GroupPortalLink } from "@/lib/group-portal-links"
import { cn } from "@/lib/utils"

export function PortalBrandLogo({
  portal,
  tone,
}: {
  portal: GroupPortalLink
  tone?: "on-light" | "on-dark"
}) {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const logoSrc =
    tone === "on-dark"
      ? portal.logoSrcDark || portal.logoSrc
      : tone === "on-light"
        ? portal.logoSrc
        : mounted && resolvedTheme === "dark" && portal.logoSrcDark
          ? portal.logoSrcDark
          : portal.logoSrc

  const hideUntilTheme = !tone && !mounted
  const onDark = tone === "on-dark"

  if (portal.logoVariant === "cars") {
    return (
      <div className="group-portal__portal-logo group-portal__portal-logo--cars gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoSrc}
          alt=""
          width={portal.logoWidth}
          height={portal.logoHeight}
          className="group-portal__portal-logo-img shrink-0"
        />
        <span className="h-9 w-px shrink-0 bg-[#E31B23]" aria-hidden />
        <span className="flex min-w-0 flex-col justify-center leading-none">
          <span
            className={`text-lg font-semibold tracking-tight md:text-xl ${onDark ? "text-white" : "text-[var(--group-ink)]"}`}
          >
            Amen Cars
          </span>
          <span
            className={`mt-1 text-[9px] font-medium uppercase tracking-[0.28em] ${onDark ? "text-white/65" : "text-[var(--group-muted)]"}`}
          >
            {portal.subtitle ?? "Occasion"}
          </span>
        </span>
      </div>
    )
  }

  return (
    <div className="group-portal__portal-logo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc}
        alt={portal.brand}
        width={portal.logoWidth}
        height={portal.logoHeight}
        className={cn("group-portal__portal-logo-img", hideUntilTheme && "opacity-0")}
      />
    </div>
  )
}
