"use client"

import { useState } from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export function ShopProductGallery({ images, name }: { images: string[]; name: string }) {
  const safeImages = images.filter(Boolean)
  const [active, setActive] = useState(0)

  if (!safeImages.length) return null

  const current = safeImages[active] ?? safeImages[0]
  const hasMany = safeImages.length > 1

  const go = (delta: number) => {
    setActive((i) => (i + delta + safeImages.length) % safeImages.length)
  }

  return (
    <div className="shop-product-gallery-wrap">
      <div className="shop-product-gallery relative min-h-[16rem] md:min-h-[22rem] lg:min-h-[28rem]">
        <Image
          src={current}
          alt={name}
          width={1200}
          height={900}
          priority
          unoptimized
          sizes="(min-width: 1024px) 55vw, 100vw"
          className="h-full w-full object-contain p-6 md:p-10"
        />
        {hasMany ? (
          <>
            <button
              type="button"
              className="shop-gallery-nav shop-gallery-nav-prev"
              onClick={() => go(-1)}
              aria-label="Image précédente"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="shop-gallery-nav shop-gallery-nav-next"
              onClick={() => go(1)}
              aria-label="Image suivante"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}
      </div>
      {hasMany ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {safeImages.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                "shop-gallery-thumb shrink-0",
                index === active && "shop-gallery-thumb-active",
              )}
              aria-label={`Voir image ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
            >
              <Image
                src={src}
                alt=""
                width={96}
                height={72}
                sizes="96px"
                unoptimized
                className="h-full w-full object-contain p-1"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
