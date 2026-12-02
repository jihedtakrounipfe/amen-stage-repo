"use client"

import { useId, useState } from "react"
import { cn } from "@/lib/utils"

function StarGlyph({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 2.35 14.62 8.2l6.38.86-4.68 4.4 1.2 6.32L12 16.72l-5.52 3.06 1.2-6.32-4.68-4.4 6.38-.86L12 2.35Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1}
        strokeLinejoin="round"
      />
    </svg>
  )
}

type RatingStarsProps = {
  value: number
  onChange?: (value: number) => void
  readOnly?: boolean
  size?: "sm" | "md"
  className?: string
}

export function RatingStars({
  value,
  onChange,
  readOnly = false,
  size = "md",
  className,
}: RatingStarsProps) {
  const [hover, setHover] = useState(0)
  const labelId = useId()
  const shown = hover || value
  const starSize = size === "sm" ? "h-3.5 w-3.5" : "h-6 w-6"

  return (
    <div
      role={readOnly ? "img" : "radiogroup"}
      aria-labelledby={labelId}
      aria-label={`${value} sur 5`}
      className={cn("inline-flex items-center gap-1.5", className)}
      onMouseLeave={() => setHover(0)}
    >
      <span id={labelId} className="sr-only">
        {value} sur 5
      </span>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= shown
        const color = filled
          ? "text-[var(--trading-crimson)]"
          : "text-black/20 dark:text-white/25"

        if (readOnly) {
          return (
            <StarGlyph key={n} filled={filled} className={cn(starSize, color)} />
          )
        }

        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            aria-label={`${n} sur 5`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onClick={() => onChange?.(n)}
            className="rounded-sm p-0.5 outline-none transition-opacity duration-150 hover:opacity-80 focus-visible:ring-1 focus-visible:ring-[var(--trading-crimson)]/40"
          >
            <StarGlyph filled={filled} className={cn(starSize, color, "transition-colors duration-150")} />
          </button>
        )
      })}
    </div>
  )
}
