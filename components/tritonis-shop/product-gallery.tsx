"use client"

import Image from "next/image"
import { useState } from "react"

export function TritonisShopProductGallery({
  images,
  name,
}: {
  images: string[]
  name: string
}) {
  const [active, setActive] = useState(0)
  const [failed, setFailed] = useState<Record<number, boolean>>({})
  const valid = images.filter((src, index) => src && !failed[index])
  const current = images[active] && !failed[active] ? images[active] : valid[0] || null

  if (!current) {
    return (
      <div className="ts-product-gallery">
        <div className="flex h-full min-h-[320px] items-center justify-center px-6 text-center text-[var(--ts-muted)]">
          {name}
        </div>
      </div>
    )
  }

  return (
    <div className="ts-product-gallery-wrap">
      <div className="ts-product-gallery">
        <Image
          key={current}
          src={current}
          alt={name}
          fill
          unoptimized={
            current.includes("blob.vercel-storage.com") || current.includes("images.unsplash.com")
          }
          className="object-contain p-6 md:p-10"
          sizes="(max-width: 1024px) 100vw, 55vw"
          priority
          onError={() => setFailed((prev) => ({ ...prev, [active]: true }))}
        />
      </div>
      {images.length > 1 ? (
        <div className="ts-product-thumbs" role="list">
          {images.map((src, index) => {
            if (failed[index]) return null
            return (
              <button
                key={`${src}-${index}`}
                type="button"
                role="listitem"
                className={`ts-product-thumb${index === active ? " is-active" : ""}`}
                onClick={() => setActive(index)}
                aria-label={`Image ${index + 1}`}
              >
                <Image src={src} alt="" width={96} height={96} className="object-contain p-1.5" />
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
