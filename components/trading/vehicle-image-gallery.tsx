"use client"

import { useState } from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslations } from "next-intl"

interface VehicleImageGalleryProps {
  images: string[]
  vehicleName: string
}

export function VehicleImageGallery({ images, vehicleName }: VehicleImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const t = useTranslations('vehicles')

  if (images.length === 0) {
    return (
      <div className="flex h-[500px] md:h-[600px] items-center justify-center rounded-xl bg-gradient-to-br from-trading-bg-soft via-trading-gray-light to-trading-bg-soft border-2 border-gold/20">
        <span className="text-trading-text-light text-lg">{t('imagePlaceholder')}</span>
      </div>
    )
  }

  const currentImage = images[selectedIndex]
  const hasMultipleImages = images.length > 1

  const goToPrevious = () => {
    setSelectedIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
  }

  const goToNext = () => {
    setSelectedIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
  }

  return (
    <div className="space-y-4">
      {/* Image principale */}
      <div className="relative h-[500px] md:h-[600px] w-full overflow-hidden rounded-xl border-2 border-gold/20 shadow-2xl group">
        <Image
          src={currentImage}
          alt={`${vehicleName} - Image ${selectedIndex + 1}`}
          fill
          className="object-cover transition-opacity duration-300"
          priority={selectedIndex === 0}
          sizes="(max-width: 768px) 100vw, 900px"
          quality={75}
        />
        
        {/* Navigation buttons */}
        {hasMultipleImages && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-4 top-1/2 -translate-y-1/2 bg-trading-bg-card/80 hover:bg-trading-bg-card text-gold border-2 border-gold/30 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={goToPrevious}
              aria-label="Image précédente"
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-trading-bg-card/80 hover:bg-trading-bg-card text-gold border-2 border-gold/30 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={goToNext}
              aria-label="Image suivante"
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </>
        )}

        {/* Image counter */}
        {hasMultipleImages && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 text-white px-4 py-2 rounded-full text-sm font-semibold backdrop-blur-sm">
            {selectedIndex + 1} / {images.length}
          </div>
        )}
      </div>

      {/* Miniatures */}
      {hasMultipleImages && (
        <div className="grid grid-cols-4 gap-3">
          {images.slice(0, 8).map((image, index) => (
            <button
              key={index}
              onClick={() => setSelectedIndex(index)}
              className={`relative h-24 md:h-32 w-full overflow-hidden rounded-lg border-2 transition-all group ${
                selectedIndex === index
                  ? 'border-gold shadow-lg shadow-gold/30 scale-105'
                  : 'border-gold/20 hover:border-gold'
              }`}
              aria-label={`Voir l'image ${index + 1}`}
            >
              <Image
                src={image}
                alt={`${vehicleName} - Miniature ${index + 1}`}
                fill
                className={`object-cover transition-all duration-300 ${
                  selectedIndex === index
                    ? 'scale-100 opacity-100'
                    : 'group-hover:scale-110 opacity-90'
                }`}
                sizes="(max-width: 768px) 25vw, 180px"
                quality={60}
              />
              {selectedIndex === index && (
                <div className="absolute inset-0 bg-gold/20 border-2 border-gold" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}


