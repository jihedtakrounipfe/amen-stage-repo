"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { useLocale } from "next-intl"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { adHtmlFromCopy, announceHtmlPlain, type ShopShowcaseCopy } from "@/lib/amen-shop-announce"
import { useGrosPath } from "./site-context"

function localeKey(locale: string): "fr" | "en" | "ar" {
  if (locale === "ar" || locale === "en") return locale
  return "fr"
}

function AdHtml({
  html,
  href,
}: {
  html: string
  href: string
}) {
  const inner = <div className="shop-announce-html" dangerouslySetInnerHTML={{ __html: html }} />
  if (!href || /<a\s/i.test(html)) return inner
  return (
    <Link href={href} className="shop-announce-html-wrap">
      {inner}
    </Link>
  )
}

export function ShopHomeShowcase({
  slides,
  tiles,
}: {
  slides: ShopShowcaseCopy[]
  tiles: ShopShowcaseCopy[]
}) {
  const locale = useLocale()
  const lang = localeKey(locale)
  const shopHref = useGrosPath()
  const isAr = locale === "ar"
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
    if (paused || count < 2) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => go(1), 5600)
    return () => window.clearInterval(timer)
  }, [go, paused, index, count])

  const current = slides[index]
  const Prev = isAr ? ChevronRight : ChevronLeft
  const Next = isAr ? ChevronLeft : ChevronRight

  if (!slides.length && !tiles.length) return null

  return (
    <section className="shop-announce" aria-label={isAr ? "إعلانات أمين شوب" : "Annonces Amen Shop"}>
      <div className="shop-container">
        <div className="shop-announce__grid">
          {slides.length ? (
          <div
            className={`shop-billboard${paused ? " is-paused" : ""}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className="shop-billboard__viewport">
              <div
                className="shop-billboard__track"
                style={{ transform: `translate3d(-${index * 100}%,0,0)` }}
              >
                {slides.map((slide, slideIndex) => {
                  const html = adHtmlFromCopy(slide, lang)
                  const href = shopHref(slide.href)
                  return (
                    <article
                      key={slide.id}
                      className={`shop-billboard__slide shop-billboard__slide--html shop-billboard__slide--${slide.tone || slide.id}`}
                      aria-hidden={slideIndex !== index}
                      dir={isAr ? "rtl" : "ltr"}
                    >
                      <AdHtml html={html} href={href} />
                    </article>
                  )
                })}
              </div>
            </div>

            {count > 1 ? (
              <>
            <button
              type="button"
              className="shop-billboard__nav shop-billboard__nav--prev"
              onClick={() => go(-1)}
              aria-label={isAr ? "السابق" : "Précédent"}
            >
              <Prev />
            </button>
            <button
              type="button"
              className="shop-billboard__nav shop-billboard__nav--next"
              onClick={() => go(1)}
              aria-label={isAr ? "التالي" : "Suivant"}
            >
              <Next />
            </button>
              </>
            ) : null}

            <div className="shop-billboard__dots" role="tablist">
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={announceHtmlPlain(adHtmlFromCopy(slide, lang))}
                  className={`shop-billboard__dot${i === index ? " is-active" : ""}`}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
          </div>
          ) : null}

          <div className="shop-deals shop-deals--side">
            {tiles.map((tile) => {
              const html = adHtmlFromCopy(tile, lang)
              const href = shopHref(tile.href)
              return (
                <article
                  key={tile.id}
                  className={`shop-deal shop-deal--html shop-deal--${tile.tone || tile.id}`}
                  dir={isAr ? "rtl" : "ltr"}
                >
                  <AdHtml html={html} href={href} />
                </article>
              )
            })}
          </div>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {current ? announceHtmlPlain(adHtmlFromCopy(current, lang)) : ""}
      </span>
    </section>
  )
}
