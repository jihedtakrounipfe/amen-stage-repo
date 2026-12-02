import Image from "next/image"

export type ServiceCoverVariant = "global" | "maghreb" | "photo"

const GLOBAL_FLAGS = [
  { src: "/trading/drapeau-chine.jpg", alt: "Chine" },
  { src: "/trading/drapeau-japon.jpg", alt: "Japon" },
  { src: "/trading/drapeau-coree.jpg", alt: "Corée" },
  { src: "/trading/drapeau-ue.jpg", alt: "Union européenne" },
  { src: "/trading/drapeau-canada.jpg", alt: "Canada" },
] as const

const MAGHREB_MENA_FLAGS = [
  { src: "/trading/drapeau-algerie.jpg", alt: "Algérie" },
  { src: "/trading/drapeau-libye.jpg", alt: "Libye" },
  { src: "/trading/drapeau-tunisie.jpg", alt: "Tunisie" },
  { src: "/trading/drapeau-emirats-arabes-unis.jpg", alt: "Émirats arabes unis" },
] as const

/** Photo Pexels — véhicules sur porte-voiture / export maritime (licence Pexels) */
const SERVICE_GLOBAL_IMAGE = "/trading/service-global.jpg"

type ServiceCardCoverProps = {
  variant: ServiceCoverVariant
  title: string
  imageSrc?: string
  className?: string
  imageClassName?: string
}

export function ServiceCardCover({
  variant,
  title,
  imageSrc,
  className = "absolute inset-0",
  imageClassName = "object-cover",
}: ServiceCardCoverProps) {
  if (variant === "global") {
    return (
      <div className={className}>
        <Image
          src={SERVICE_GLOBAL_IMAGE}
          alt={title}
          fill
          className={imageClassName}
          sizes="(max-width: 768px) 100vw, 50vw"
          quality={65}
          loading="lazy"
          fetchPriority="low"
        />
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
          {GLOBAL_FLAGS.map((flag) => (
            <div
              key={flag.src}
              className="relative h-9 w-9 overflow-hidden rounded-full border-2 border-gold/40"
            >
              <Image src={flag.src} alt={flag.alt} fill className="object-cover" sizes="36px" unoptimized fetchPriority="low" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (variant === "maghreb") {
    return (
      <div
        className={`${className} bg-gradient-to-br from-[#1c1814] via-trading-bg-card to-[#2a2218]`}
      >
        <div className="absolute inset-0 flex items-center justify-center gap-5 px-6 sm:gap-7">
          {MAGHREB_MENA_FLAGS.map((flag) => (
            <div
              key={flag.src}
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-gold/35 sm:h-16 sm:w-16 md:h-20 md:w-20"
            >
              <Image src={flag.src} alt={flag.alt} fill className="object-cover" sizes="80px" unoptimized fetchPriority="low" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!imageSrc) return null

  return (
    <div className={className}>
      <Image
        src={imageSrc}
        alt={title}
        fill
        className={imageClassName}
        sizes="(max-width: 768px) 100vw, 50vw"
        quality={65}
        loading="lazy"
        fetchPriority="low"
      />
    </div>
  )
}
