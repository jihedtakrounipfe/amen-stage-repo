"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import { useCarsPath } from "./site-context"

type CarsLogoProps = {
  tone?: "light" | "dark" | "auto"
  className?: string
  priority?: boolean
  size?: "sm" | "lg"
}

const MARK_LIGHT = "/cars/logo/logo-mark-light.png?v=3"
const MARK_DARK = "/cars/logo/logo-mark-dark.png?v=3"

export function CarsLogo({ tone = "auto", className, priority, size = "sm" }: CarsLogoProps) {
  const homeHref = useCarsPath()("/cars")
  const onDark = tone === "dark"
  const large = size === "lg"
  const markClass = large
    ? "h-28 w-auto object-contain md:h-40"
    : "h-10 w-auto object-contain md:h-12"

  const marks =
    tone === "auto" ? (
      <>
        <img
          src={MARK_LIGHT}
          alt=""
          width={450}
          height={337}
          className={cn(markClass, "dark:hidden")}
          loading={priority ? "eager" : "lazy"}
        />
        <img
          src={MARK_DARK}
          alt=""
          width={450}
          height={337}
          className={cn("hidden object-contain dark:block", markClass)}
          loading={priority ? "eager" : "lazy"}
        />
      </>
    ) : (
      <img
        src={onDark ? MARK_DARK : MARK_LIGHT}
        alt=""
        width={450}
        height={337}
        className={cn("object-contain", markClass)}
        loading={priority ? "eager" : "lazy"}
      />
    )

  if (large) {
    return (
      <Link
        href={homeHref}
        className={cn("inline-flex flex-col items-center text-center transition-opacity hover:opacity-80", className)}
        aria-label="Amen Cars"
      >
        {marks}
        <span className="mt-6 h-px w-10 bg-[#E31B23]" />
        <span
          className={cn(
            "mt-5 font-serif text-3xl font-medium tracking-[0.06em] md:text-4xl",
            onDark ? "text-white" : "text-amen-text-dark",
          )}
        >
          Amen Cars
        </span>
      </Link>
    )
  }

  return (
    <Link
      href={homeHref}
      className={cn("inline-flex items-center gap-3 transition-opacity hover:opacity-80", className)}
      aria-label="Amen Cars"
    >
      {marks}
      <span className="h-8 w-px bg-[#E31B23]" />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-serif text-xl font-medium tracking-[0.04em] md:text-2xl",
            onDark ? "text-white" : "text-amen-text-dark",
          )}
        >
          Amen Cars
        </span>
        <span
          className={cn(
            "mt-1 text-[9px] font-medium uppercase tracking-[0.28em]",
            onDark ? "text-white/50" : "text-amen-text-soft",
          )}
        >
          Occasion
        </span>
      </span>
    </Link>
  )
}
