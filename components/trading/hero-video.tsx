"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"

interface HeroVideoProps {
  videoSrc?: string
  posterSrc?: string
  imageSrc?: string
  title?: string
  subtitle?: string
  worldwideLine?: string
  ctaText?: string
  ctaLink?: string
  showFlags?: boolean
}

const HERO_FLAGS = [
  { src: "/trading/drapeau-tunisie.jpg", alt: "Drapeau de la Tunisie" },
  { src: "/trading/drapeau-chine.jpg", alt: "Drapeau de la Chine" },
  { src: "/trading/drapeau-libye.jpg", alt: "Drapeau de la Libye" },
  { src: "/trading/drapeau-canada.jpg", alt: "Drapeau du Canada" },
  { src: "/trading/drapeau-ue.jpg", alt: "Drapeau de l'Union européenne" },
  { src: "/trading/drapeau-japon.jpg", alt: "Drapeau du Japon" },
  { src: "/trading/drapeau-algerie.jpg", alt: "Drapeau de l'Algérie" },
  { src: "/trading/drapeau-coree.jpg", alt: "Drapeau de la Corée" },
] as const

export function HeroVideo({
  videoSrc = "/videos/luxury-hero.mp4",
  posterSrc = "/videos/byd-atto-hero-poster.jpg",
  imageSrc,
  title,
  subtitle,
  worldwideLine,
  ctaText,
  ctaLink,
  showFlags = false,
}: HeroVideoProps) {
  const poster = posterSrc || imageSrc
  const heroRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [videoReady, setVideoReady] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false)

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches
    const isNarrow = window.matchMedia("(max-width: 767px)").matches

    // Mobile / data saver / reduced motion : poster uniquement (gros gain LCP)
    if (reduceMotion || connection?.saveData || (isNarrow && isCoarsePointer)) {
      return
    }

    const enableVideo = () => setShouldLoadVideo(true)
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") {
        return window.requestIdleCallback(enableVideo, { timeout: 2500 })
      }
      return window.setTimeout(enableVideo, 400)
    }

    let idleId: number | undefined
    const onLoad = () => {
      idleId = schedule() as number
    }

    if (document.readyState === "complete") {
      onLoad()
    } else {
      window.addEventListener("load", onLoad, { once: true })
    }

    return () => {
      window.removeEventListener("load", onLoad)
      if (idleId === undefined) return
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId)
      } else {
        window.clearTimeout(idleId)
      }
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video || videoFailed || !shouldLoadVideo) return

    const markReady = () => setVideoReady(true)
    video.addEventListener("loadedmetadata", markReady)
    video.addEventListener("loadeddata", markReady)
    video.addEventListener("canplay", markReady)
    video.addEventListener("playing", markReady)

    video.play().catch(() => {
      // Autoplay bloqué — le poster reste visible
    })

    return () => {
      video.removeEventListener("loadedmetadata", markReady)
      video.removeEventListener("loadeddata", markReady)
      video.removeEventListener("canplay", markReady)
      video.removeEventListener("playing", markReady)
    }
  }, [videoFailed, shouldLoadVideo])

  useEffect(() => {
    const hero = heroRef.current
    const titleEl = titleRef.current
    if (!hero || !titleEl) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect()
        const progress = Math.min(1, Math.max(0, -rect.top / (rect.height || 1)))
        if (progress === 0) {
          titleEl.style.transform = ""
          titleEl.style.opacity = ""
        } else {
          titleEl.style.transform = `translate3d(0, ${progress * 100}px, 0)`
          titleEl.style.opacity = String(1 - progress * 0.5)
        }
        ticking = false
      })
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const showGradientFallback = imageError || !poster

  return (
    <section ref={heroRef} className="relative h-screen w-full overflow-hidden" style={{ paddingTop: "80px" }}>
      <div className="absolute inset-0 z-0">
        {showGradientFallback && (
          <div className="absolute inset-0 z-0 h-full w-full overflow-hidden bg-gradient-to-br from-trading-bg via-trading-bg-soft to-trading-bg">
            <div className="absolute inset-0 bg-gold/10" />
            <div className="absolute inset-0 animate-shimmer" />
          </div>
        )}

        {poster && (
          <div
            className={`absolute inset-0 z-[1] transition-opacity duration-500 ${
              videoReady && shouldLoadVideo ? "opacity-0" : "opacity-100"
            }`}
          >
            <picture>
              <source srcSet="/videos/byd-atto-hero-poster.webp" type="image/webp" />
              <img
                src={poster}
                alt=""
                width={960}
                height={540}
                className="absolute inset-0 h-full w-full object-cover"
                fetchPriority="high"
                decoding="async"
                onError={() => setImageError(true)}
              />
            </picture>
          </div>
        )}

        {shouldLoadVideo && !videoFailed && (
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            preload="none"
            poster={poster}
            className="absolute inset-0 z-[2] h-full w-full object-cover"
            onError={() => setVideoFailed(true)}
          >
            <source src={videoSrc} type="video/mp4" />
            <track
              kind="captions"
              src="/videos/hero-ambient-captions.vtt"
              srcLang="fr"
              label="Français"
            />
          </video>
        )}

        <div className="hero-video-overlay absolute inset-0 z-[3]" />
      </div>

      {(title || subtitle || worldwideLine || showFlags || (ctaText && ctaLink)) && (
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center">
          {title ? (
            <h1
              ref={titleRef}
              className="hero-title-on-video  mb-4 md:mb-6 text-4xl font-semibold md:text-6xl lg:text-7xl font-serif tracking-tight animate-fade-in-up"
            >
              {title}
            </h1>
          ) : null}
          {subtitle ? (
            <p
              className="hero-subtitle-on-video mb-3 md:mb-4 max-w-3xl text-base md:text-lg lg:text-xl leading-relaxed font-semibold animate-fade-in-up"
              style={{ animationDelay: "0.2s" }}
            >
              {subtitle}
            </p>
          ) : null}
          {worldwideLine ? (
            <p
              className="hero-subtitle-on-video mb-8 md:mb-10 text-base md:text-lg lg:text-xl leading-relaxed font-semibold animate-fade-in-up"
              style={{ animationDelay: "0.35s" }}
            >
              {worldwideLine}
            </p>
          ) : null}
          {showFlags ? (
            <div
              className="flex flex-wrap justify-center items-center gap-4 md:gap-6 animate-fade-in-up"
              style={{ animationDelay: "0.5s" }}
            >
              {HERO_FLAGS.map((flag) => (
                <div
                  key={flag.src}
                  className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full overflow-hidden shadow-luxe border-2 border-white/30"
                >
                  <Image
                    src={flag.src}
                    alt={flag.alt}
                    width={80}
                    height={80}
                    sizes="80px"
                    loading="lazy"
                    fetchPriority="low"
                    decoding="async"
                    unoptimized
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          ) : null}
          {ctaText && ctaLink ? (
            <Button
              asChild
              variant="luxury"
              size="lg"
              className="mt-8 h-auto min-h-12 px-10 py-5 text-lg font-semibold rounded-xl shadow-lg animate-fade-in-up"
              style={{ animationDelay: "0.6s" }}
            >
              <Link href={ctaLink}>
                {ctaText}
              </Link>
            </Button>
          ) : null}
        </div>
      )}
    </section>
  )
}
