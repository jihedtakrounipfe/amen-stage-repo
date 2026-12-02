"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

export type TritonisShopPromoSlide = {
  id: string
  /** Nom historique (optionnel) ou hex libre. */
  tone: string
  /** Couleur CSS résolue (#rrggbb). */
  color: string
  title: string
  deal: string
  /** HTML de la zone texte (titre + offre) — design bandeau conservé. */
  html?: string
  href: string
  products: Array<{
    id: string
    name: string
    image: string
  }>
}

export function TritonisShopPromoDeals({ slides }: { slides: TritonisShopPromoSlide[] }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = slides.length

  const go = useCallback(
    (dir: -1 | 1) => {
      if (count < 2) return
      setIndex((current) => (current + dir + count) % count)
    },
    [count],
  )

  useEffect(() => {
    if (count < 2 || paused) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) return
    const timer = window.setInterval(() => go(1), 6500)
    return () => window.clearInterval(timer)
  }, [count, go, index, paused])

  if (!count) return null

  const current = slides[index]

  return (
    <section
      className="ts-promo-banner"
      aria-roledescription="carousel"
      aria-label="Annonces et offres"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="ts-promo-viewport">
        <div
          className="ts-promo-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((slide, slideIndex) => (
            <Link
              key={slide.id}
              href={slide.href}
              className="ts-promo-slide"
              style={{ backgroundColor: slide.color }}
              aria-hidden={slideIndex !== index}
              tabIndex={slideIndex === index ? 0 : -1}
            >
              <div className="ts-promo-copy">
                {slide.html ? (
                  <div
                    className="ts-promo-html"
                    dangerouslySetInnerHTML={{ __html: slide.html }}
                  />
                ) : (
                  <>
                    <h2 className="ts-promo-title">{slide.title}</h2>
                    {slide.deal ? <p className="ts-promo-deal">{slide.deal}</p> : null}
                  </>
                )}
              </div>
              <div className="ts-promo-products" aria-hidden>
                {slide.products.slice(0, 4).map((product) => (
                  <div key={product.id} className="ts-promo-product">
                    {product.image ? (
                      <Image
                        src={product.image}
                        alt=""
                        fill
                        className="object-contain"
                        sizes="(max-width: 768px) 28vw, 18vw"
                        priority={slideIndex === 0}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {count > 1 ? (
        <>
          <button type="button" className="ts-promo-nav ts-promo-nav--prev" onClick={() => go(-1)} aria-label="Annonce précédente">
            <ChevronLeft strokeWidth={1.75} />
          </button>
          <button type="button" className="ts-promo-nav ts-promo-nav--next" onClick={() => go(1)} aria-label="Annonce suivante">
            <ChevronRight strokeWidth={1.75} />
          </button>
          <div className="ts-promo-dots" role="tablist" aria-label="Annonces">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={slide.title}
                className={`ts-promo-dot${i === index ? " is-active" : ""}`}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
        </>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {current?.title}
        {current?.deal ? ` — ${current.deal}` : ""}
      </span>
    </section>
  )
}
