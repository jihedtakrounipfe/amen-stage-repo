"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import { useGrosPath } from "./site-context"

const AMEN_LIGHT = "/shop/logo/logo-amen.png?v=7"
const AMEN_DARK = "/shop/logo/logo-amen-dark.png?v=7"
const FULL_LIGHT = "/shop/logo/logo-full.png?v=7"
const FULL_DARK = "/shop/logo/logo-full-dark.png?v=7"

const AMEN_INTRINSIC = { width: 900, height: 444 } as const
const FULL_INTRINSIC = { width: 900, height: 509 } as const

const BOX_CLASS = {
  header: "relative h-10 w-[8.45rem] sm:h-11 sm:w-[9.3rem]",
  default: "relative h-16 w-[8.5rem]",
  large: "relative h-[6rem] w-[10.6rem] sm:h-[7.25rem] sm:w-[12.8rem]",
  contact: "relative h-[6rem] w-[10.6rem] sm:h-[7.25rem] sm:w-[12.8rem]",
  full: "relative w-full max-w-[22rem] sm:max-w-[26rem] aspect-[900/509]",
  footer: "relative h-14 w-[11.8rem] sm:h-16 sm:w-[13.5rem]",
} as const

/** Logo Amen Shop : variante compacte (A + nom) ou complète (nom + slogan). */
export function GrosLogo({
  tone = "auto",
  className,
  priority,
  size = "header",
  variant = "amen",
}: {
  tone?: "light" | "dark" | "auto"
  className?: string
  priority?: boolean
  size?: keyof typeof BOX_CLASS
  variant?: "amen" | "full"
}) {
  const homeHref = useGrosPath()("/gros")
  const loading = priority ? "eager" : "lazy"
  const imgClass = "absolute inset-0 h-full w-full object-contain object-left"
  const intrinsic = variant === "full" ? FULL_INTRINSIC : AMEN_INTRINSIC
  const lightSrc = variant === "full" ? FULL_LIGHT : AMEN_LIGHT
  const darkSrc = variant === "full" ? FULL_DARK : AMEN_DARK

  const picture =
    tone === "dark" ? (
      <img src={darkSrc} alt="Amen Shop" width={intrinsic.width} height={intrinsic.height} className={imgClass} loading={loading} />
    ) : tone === "light" ? (
      <img src={lightSrc} alt="Amen Shop" width={intrinsic.width} height={intrinsic.height} className={imgClass} loading={loading} />
    ) : (
      <>
        <img
          src={lightSrc}
          alt="Amen Shop"
          width={intrinsic.width}
          height={intrinsic.height}
          className={cn(imgClass, "dark:invisible")}
          loading={loading}
        />
        <img
          src={darkSrc}
          alt=""
          aria-hidden
          width={intrinsic.width}
          height={intrinsic.height}
          className={cn(imgClass, "invisible dark:visible")}
          loading={loading}
        />
      </>
    )

  return (
    <Link
      href={homeHref}
      className={cn("inline-flex shrink-0 items-center justify-center", BOX_CLASS[size], className)}
      aria-label="Amen Shop"
    >
      {picture}
    </Link>
  )
}
