import Image from "next/image"
import { getCompanyName } from "@/lib/brand"
import { cn } from "@/lib/utils"

type TritonisLogoLayout = "mark" | "wordmark" | "full"

type TritonisLogoProps = {
  /** mark = emblem only; wordmark = emblem + TRITONIS; full = all slogans */
  layout?: TritonisLogoLayout
  className?: string
  priority?: boolean
  sizes?: string
}

const LOGO_FULL = "/trading/logo/logo-tt.png"
const LOGO_WORDMARK = "/trading/logo/logo-tt.png"
const LOGO_MARK = "/trading/logo/logo-tt.png"

const DIMENSIONS = {
  full: { width: 1312, height: 1199 },
  wordmark: { width: 1312, height: 1199 },
  mark: { width: 1312, height: 1199 },
} as const

const SRC = {
  full: LOGO_FULL,
  wordmark: LOGO_WORDMARK,
  mark: LOGO_MARK,
} as const

export function TritonisLogo({
  layout = "wordmark",
  className,
  priority = false,
  sizes,
}: TritonisLogoProps) {
  const companyName = getCompanyName("trading")
  const size = DIMENSIONS[layout]
  const defaultImgClass =
    layout === "mark"
      ? "block h-11 w-auto max-h-12 object-contain object-center md:h-12"
      : layout === "full"
        ? "block h-auto w-auto max-h-72 max-w-[340px] object-contain object-center"
        : "block h-auto w-auto max-h-[4.75rem] object-contain object-center md:max-h-[5.25rem]"

  return (
    <span className={cn("relative mx-auto inline-flex items-center justify-center overflow-visible leading-none", className)}>
      <Image
        src={SRC[layout]}
        alt={companyName}
        width={size.width}
        height={size.height}
        priority={priority}
        quality={92}
        decoding="async"
        fetchPriority={priority ? "high" : "low"}
        sizes={
          sizes ||
          (layout === "mark"
            ? "96px"
            : layout === "full"
              ? "680px"
              : "(max-width: 768px) 320px, 400px")
        }
        className={`${defaultImgClass} leading-none`}
      />
    </span>
  )
}
