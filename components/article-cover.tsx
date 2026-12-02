import Image from "next/image"
import { cn } from "@/lib/utils"
import { type ArticleCoverBrand, type AssignedCover } from "@/lib/article-cover"

type ArticleCoverProps = {
  brand: ArticleCoverBrand
  title: string
  excerpt?: string | null
  category?: string | null
  slug: string
  locale?: string
  size?: "hero" | "card" | "thumb"
  className?: string
  assigned?: AssignedCover
}

export function ArticleCover({
  title,
  size = "card",
  className,
  assigned,
  brand,
}: ArticleCoverProps) {
  const src = assigned?.src || ""

  return (
    <div className={cn("relative overflow-hidden bg-[#F3EDE3]", className)}>
      {src ? (
        <Image
          src={src}
          alt={title}
          fill
          className="object-cover"
          sizes={size === "hero" ? "100vw" : size === "thumb" ? "80px" : "(max-width: 768px) 100vw, 50vw"}
          priority={size === "hero"}
        />
      ) : (
        <div
          className={cn(
            "absolute inset-0 bg-gradient-to-br",
            brand === "amen"
              ? "from-[#EEF0FA] via-[#D9DCF3] to-[#B4AEFC]"
              : "from-[#FFFFFF] via-[#F0F0F0] to-[#C5C9CE]/40"
          )}
          aria-hidden
        />
      )}
    </div>
  )
}
