import Link from "next/link"
import {
  GROUP_ICONS_BASE,
  siteIconUrl,
  SITE_ICON_CACHE,
} from "@/lib/site-icons"

const GROUP_HERO_MARK = "/group/logo-a-mark.png"

export function GroupLogoMark({
  href = "/",
  linked = true,
  variant = "footer",
  className,
}: {
  href?: string
  linked?: boolean
  /** footer = icône 48px ; header = barre du haut ; footer-large = icône HD ; hero = marque large */
  variant?: "footer" | "header" | "footer-large" | "hero"
  className?: string
}) {
  const isFooter = variant === "footer" || variant === "header"
  const isFooterLarge = variant === "footer-large"
  const src = isFooter
    ? siteIconUrl(GROUP_ICONS_BASE, "favicon-48x48.png", SITE_ICON_CACHE.group)
    : isFooterLarge
      ? siteIconUrl(GROUP_ICONS_BASE, "icon-512.png", SITE_ICON_CACHE.group)
      : `${GROUP_HERO_MARK}?${SITE_ICON_CACHE.group}`

  const defaultClass =
    variant === "header"
      ? "h-8 w-8 object-contain md:h-9 md:w-9"
      : isFooter
        ? "h-7 w-7 object-contain md:h-8 md:w-8"
        : isFooterLarge
          ? "h-20 w-20 object-contain md:h-[5.25rem] md:w-[5.25rem]"
          : "h-16 w-auto max-w-[min(100%,14rem)] object-contain md:h-20 lg:h-24"

  const img = (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt=""
      width={isFooter ? 48 : isFooterLarge ? 512 : 694}
      height={isFooter ? 48 : isFooterLarge ? 512 : 444}
      className={className ?? defaultClass}
      decoding="async"
    />
  )

  if (!linked) return <span className="inline-flex shrink-0 items-center">{img}</span>

  return (
    <Link href={href} className="inline-flex shrink-0 items-center" aria-label="Amen Global">
      {img}
    </Link>
  )
}
