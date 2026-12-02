"use client"

import { useEffect, useState } from "react"

type HeroSlide = {
  src: string
  label: string
}

export function TritonisPortalHeroVisual({ slides }: { slides: HeroSlide[] }) {
  const safeSlides = slides.filter((slide) => slide.src)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (safeSlides.length < 2) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % safeSlides.length)
    }, 5500)

    return () => window.clearInterval(timer)
  }, [safeSlides.length])

  if (safeSlides.length === 0) return null

  return (
    <div className="tritonis-hero__visual">
      {safeSlides.map((slide, slideIndex) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={slide.src}
          src={slide.src}
          alt=""
          className={`tritonis-hero__media${slideIndex === index ? " is-active" : ""}`}
        />
      ))}
      <div className="tritonis-hero__veil" aria-hidden />
      {safeSlides.length > 1 ? (
        <div className="tritonis-hero__dots" role="tablist" aria-label="Images">
          {safeSlides.map((slide, slideIndex) => (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={slideIndex === index}
              aria-label={slide.label}
              className={`tritonis-hero__dot${slideIndex === index ? " is-active" : ""}`}
              onClick={() => setIndex(slideIndex)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
