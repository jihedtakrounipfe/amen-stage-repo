"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

export type ShopSimilarProductItem = {
  id: string
  href: string
  image: string
  name: string
  spec: string
  moq: string
  price: string
}

function useVisibleCount() {
  const [visible, setVisible] = useState(4)

  useEffect(() => {
    const update = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) setVisible(4)
      else if (window.matchMedia("(min-width: 640px)").matches) setVisible(2)
      else setVisible(1)
    }
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])

  return visible
}

function ShopSimilarProductTile({
  item,
  priceLabel,
  currency,
}: {
  item: ShopSimilarProductItem
  priceLabel: string
  currency: string
}) {
  return (
    <Link href={item.href} className="shop-similar-tile group">
      <div className="shop-similar-tile-media">
        <Image
          src={item.image}
          alt={item.name}
          width={160}
          height={120}
          className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.04]"
        />
      </div>
      <p className="shop-similar-tile-name">{item.name}</p>
      <p className="shop-similar-tile-spec">{item.spec}</p>
      <div className="shop-similar-tile-foot">
        <div>
          <p className="shop-similar-tile-price-label">{priceLabel}</p>
          <p className="shop-similar-tile-price">
            {item.price}
            <span className="ml-0.5 text-[0.65rem] font-medium text-[color:var(--muted)]">{currency}</span>
          </p>
        </div>
        <span className="shop-similar-tile-cta" aria-hidden>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  )
}

export function ShopSimilarProductsCarousel({
  title,
  items,
  priceLabel,
  currency,
  intervalMs = 2000,
}: {
  title: string
  items: ShopSimilarProductItem[]
  priceLabel: string
  currency: string
  intervalMs?: number
}) {
  const visibleCount = useVisibleCount()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const canSlide = items.length > visibleCount
  const maxIndex = Math.max(0, items.length - visibleCount)

  useEffect(() => {
    setIndex((current) => Math.min(current, maxIndex))
  }, [maxIndex])

  useEffect(() => {
    if (!canSlide || paused) return
    const id = window.setInterval(() => {
      setIndex((current) => (current >= maxIndex ? 0 : current + 1))
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [canSlide, maxIndex, intervalMs, paused])

  if (!items.length) return null

  const trackWidthPercent = (items.length / visibleCount) * 100
  const slideWidthPercent = 100 / items.length
  const translatePercent = index * slideWidthPercent

  return (
    <div className="mt-10 border-t border-[color:var(--line)] pt-8">
      <h2 className="text-base font-semibold">{title}</h2>
      <div
        className="shop-similar-carousel mt-4"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="shop-similar-carousel-viewport">
          <div
            className="shop-similar-carousel-track"
            style={{
              width: `${trackWidthPercent}%`,
              transform: `translate3d(-${translatePercent}%, 0, 0)`,
            }}
          >
            {items.map((item) => (
              <div
                key={item.id}
                className="shop-similar-carousel-slide"
                style={{ width: `${slideWidthPercent}%` }}
              >
                <ShopSimilarProductTile item={item} priceLabel={priceLabel} currency={currency} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
