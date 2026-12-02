import { cn } from "@/lib/utils"
import { TRITONIS_SHOP_NAME, TRITONIS_SHOP_TAGLINE } from "@/lib/tritonis-shop"

const LOGO_SRC = "/tritonis-shop/logo/tritonis-shop-logo.png?v=12"
const LOGO_WIDTH = 1359
const LOGO_HEIGHT = 1242

type TritonisShopLogoProps = {
  className?: string
  priority?: boolean
  showTagline?: boolean
  variant?: "header" | "hero" | "footer"
  animated?: boolean
}

export function TritonisShopLogo({
  className,
  priority = false,
  showTagline = false,
  variant = "header",
  animated = variant === "hero",
}: TritonisShopLogoProps) {
  const imgClass =
    variant === "hero"
      ? "h-[min(42vh,360px)] w-[min(100%,22rem)] object-contain"
      : variant === "footer"
        ? "h-[3.75rem] w-auto max-w-[11rem] object-contain object-left"
        : "h-auto w-auto object-contain object-left"

  return (
    <div
      className={cn(
        "tritonis-shop-logo",
        animated && "tritonis-shop-logo--animated",
        variant === "hero" && "tritonis-shop-logo--hero",
        variant === "footer" && "tritonis-shop-logo--footer",
        variant === "header" && "tritonis-shop-logo--header",
        className,
      )}
    >
      <div className="tritonis-shop-logo__stage">
        {animated ? <div className="tritonis-shop-logo__glow" aria-hidden /> : null}
        {animated ? <div className="tritonis-shop-logo__shimmer" aria-hidden /> : null}
        {/* Native PNG: Next/Image AVIF/WebP pixellise les bords transparents. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={LOGO_SRC}
          alt={TRITONIS_SHOP_NAME}
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          className={cn("tritonis-shop-logo__img relative z-[1]", imgClass)}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
        />
      </div>
      {showTagline ? (
        <p className="mt-3 text-center text-[11px] font-bold uppercase tracking-[0.28em] text-white/60">
          {TRITONIS_SHOP_TAGLINE}
        </p>
      ) : null}
    </div>
  )
}
