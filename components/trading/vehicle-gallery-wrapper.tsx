'use client'

import { useMemo } from 'react'
import { VehicleImageGallery } from './vehicle-image-gallery'
import { useVehicleVersion } from './vehicle-version-context'
import { parseMediaItems, resolveVersionGalleryImages } from '@/lib/vehicle-helpers'

interface VehicleGalleryWrapperProps {
  fallbackImages: string[]
  vehicleName: string
}

export function VehicleGalleryWrapper({ fallbackImages, vehicleName }: VehicleGalleryWrapperProps) {
  const { selectedVersion, versions, primaryVersionId } = useVehicleVersion()

  const images = useMemo(() => {
    const vehicleMedia = fallbackImages.map((url, index) => ({
      id: `vehicle-fallback-${index}`,
      type: 'image' as const,
      url,
      order: index,
      isPrimary: index === 0,
    }))

    const resolved = resolveVersionGalleryImages({
      selectedVersion,
      versions,
      primaryVersionId,
      vehicleImages: vehicleMedia.length > 0 ? vehicleMedia : parseMediaItems(null),
    })

    return resolved.map((m) => m.url)
  }, [selectedVersion, versions, primaryVersionId, fallbackImages])

  return (
    <VehicleImageGallery
      key={selectedVersion?.id ?? 'default'}
      images={images}
      vehicleName={vehicleName}
    />
  )
}
