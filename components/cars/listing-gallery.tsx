"use client"

import Image from "next/image"
import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

export function CarsListingGallery({
  images,
  alt,
  soldLabel,
}: {
  images: string[]
  alt: string
  soldLabel?: string
}) {
  const [index, setIndex] = useState(0)
  if (!images.length) {
    return (
      <div className="flex h-[22rem] items-center justify-center bg-amen-bg-soft text-sm uppercase tracking-[0.2em] text-amen-text-soft md:h-[32rem]">
        {alt}
      </div>
    )
  }

  const current = images[index] || images[0]
  const go = (dir: number) => {
    setIndex((prev) => (prev + dir + images.length) % images.length)
  }
  const counter = `${String(index + 1).padStart(2, "0")} / ${String(images.length).padStart(2, "0")}`

  return (
    <div>
      <div className="relative h-[22rem] overflow-hidden bg-[#0A0A0A] md:h-[32rem]">
        <Image
          src={current}
          alt={`${alt} ${index + 1}`}
          fill
          className="object-cover"
          priority
          sizes="(max-width: 1024px) 100vw, 60vw"
          quality={70}
        />
        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-[#0A0A0A]/70 text-white transition hover:bg-[#E31B23]"
              aria-label="Photo précédente"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-[#0A0A0A]/70 text-white transition hover:bg-[#E31B23]"
              aria-label="Photo suivante"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span
              className={`absolute font-serif text-sm tracking-[0.12em] text-white ${
                soldLabel ? "right-4 top-4" : "bottom-4 right-4"
              }`}
            >
              {counter}
            </span>
          </>
        ) : null}
        {soldLabel ? (
          <span className="absolute inset-x-0 bottom-0 bg-[#0A0A0A] py-3.5 text-center text-sm font-semibold uppercase tracking-[0.32em] text-white md:py-4 md:text-base">
            {soldLabel}
          </span>
        ) : null}
      </div>
      {images.length > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setIndex(i)}
              className={`relative h-16 w-24 shrink-0 overflow-hidden border transition ${
                i === index ? "border-[#E31B23]" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={url} alt="" fill className="object-cover" sizes="96px" quality={55} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
