import Link from "next/link"
import { SITE_ICON_CACHE } from "@/lib/site-icons"
import { getTritonisPortalHomeHref } from "@/lib/tritonis-portal-host"

const LOGO_MARK = "/tritonis/logo/logo-mark.png"
const CACHE = SITE_ICON_CACHE.tritonisPortal

export function TritonisPortalLogo({
  href = getTritonisPortalHomeHref(),
  linked = true,
  variant = "header",
  className,
}: {
  href?: string
  linked?: boolean
  variant?: "header" | "mark" | "footer"
  className?: string
}) {
  const src = `${LOGO_MARK}?${CACHE}`

  const defaultClass =
    variant === "header"
      ? "tritonis-portal__mark tritonis-portal__mark--header"
      : variant === "footer"
        ? "tritonis-portal__mark tritonis-portal__mark--footer"
        : "tritonis-portal__mark tritonis-portal__mark--crest"

  const img = (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt="Tritonis Global Trading"
      width={677}
      height={527}
      className={className ?? defaultClass}
      decoding="async"
    />
  )

  if (!linked) return <span className="inline-flex shrink-0 items-center">{img}</span>

  return (
    <Link href={href} className="inline-flex shrink-0 items-center" aria-label="Tritonis Global Trading">
      {img}
    </Link>
  )
}
