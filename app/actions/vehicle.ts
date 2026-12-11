"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { generateVehicleDescription } from "@/lib/gemini"
import { VehicleStatus, BusinessUnit, VehicleChannel } from "@prisma/client"
import { revalidatePath, revalidateTag } from "next/cache"
import { createMultilingualText } from "@/lib/i18n"
import { getSessionUser, assertPermission, can } from "@/lib/rbac"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { optimizeVehicleImageFile } from "@/lib/optimize-image"
import { checkMediaFile } from "@/lib/document-file-policy"
import { PricingInfo, calculatePricing, validatePricingInfo, MediaItem, parseMediaItems, validateMediaItem, TechnicalInfo, validateTechnicalInfo, ensurePrimaryMedia, setVehicleShowPrices } from "@/lib/vehicle-helpers"

async function assertVehicleMediaPermission(
  userId: string,
  businessUnit: BusinessUnit,
  channel?: VehicleChannel | string | null,
) {
  const prefix = businessUnit.toLowerCase()
  const okVehicles =
    (await can(userId, `${prefix}:vehicles:update`)) ||
    (await can(userId, `${prefix}:vehicles:create`))
  const okGros =
    businessUnit === BusinessUnit.AMEN &&
    ((await can(userId, "amen:gros:update")) || (await can(userId, "amen:gros:create")))

  if (businessUnit === BusinessUnit.AMEN && channel === VehicleChannel.WHOLESALE) {
    if (!okGros) throw new Error("FORBIDDEN")
    return
  }
  if (businessUnit === BusinessUnit.AMEN && channel && channel !== VehicleChannel.WHOLESALE) {
    if (!okVehicles) throw new Error("FORBIDDEN")
    return
  }
  if (!okVehicles && !okGros) throw new Error("FORBIDDEN")
}

/** Revalide les pages publiques liées à un véhicule */
function revalidateVehiclePublicPaths(vehicleId: string) {
  revalidatePath('/trading/vehicles')
  revalidatePath('/trading/vehicles/neuf')
  revalidatePath('/trading/vehicles/occasion')
  revalidatePath(`/trading/vehicles/${vehicleId}`)
  revalidatePath(`/admin/trading/vehicles/${vehicleId}`)
  revalidateTag('trading-featured-vehicles')
  revalidatePath('/cars')
  revalidatePath('/cars/vehicules')
  revalidatePath(`/cars/vehicules/${vehicleId}`)
  revalidatePath('/admin/cars')
  revalidatePath(`/admin/cars/${vehicleId}`)
  revalidatePath('/gros')
  revalidatePath('/gros/lots')
  revalidatePath(`/gros/lots/${vehicleId}`)
  revalidatePath('/admin/gros')
  revalidatePath(`/admin/gros/${vehicleId}`)
}

/**
 * Garde la version principale alignée avec les photos du véhicule
 * (ordre + image principale), pour que le site public suive l'admin véhicule.
 */
async function syncLinkedVersionMedia(vehicleId: string, media: MediaItem[]) {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: { versionId: true },
  })
  if (!vehicle?.versionId) return

  await prisma.vehicleVersion.update({
    where: { id: vehicle.versionId },
    data: { images: media as any },
  })
}

export async function generateDescription(
  brand: string,
  model: string,
  year: number,
  technicalInfo?: any,
  locale: string = 'fr'
) {
  const user = await getSessionUser()
  try {
    const keys = ["trading:vehicles:create", "trading:vehicles:update", "amen:vehicles:create", "amen:vehicles:update"]
    if (!(await Promise.all(keys.map((key) => can(user.id, key)))).some(Boolean)) {
      return { error: "Non autorisé" }
    }
    const description = await generateVehicleDescription(
      brand,
      model,
      year,
      technicalInfo
    )
    
    // Retourner en format multilingue (pour l'instant seulement en français)
    const multilingualDescription = createMultilingualText(description)
    
    return { success: true, description: multilingualDescription }
  } catch (error) {
    console.error("Error generating description:", error)
    return { error: "Erreur lors de la génération de la description" }
  }
}

export async function createVehicle(formData: FormData) {
  try {
    const session = await auth()

    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "AGENT")) {
      return { error: "Non autorisé" }
    }

    const brand = formData.get("brand") as string
    const model = formData.get("model") as string
    const year = parseInt(formData.get("year") as string)
    let price = parseFloat(formData.get("price") as string)
    const currency = (formData.get("currency") as string) || "USD"
    const showPrices =
      formData.get("showPricesField") === "1"
        ? formData.get("showPrices") === "true"
        : true
    const condition = formData.get("condition") as string | null
    const mileage =
      condition === "neuf"
        ? 0
        : formData.get("mileage")
          ? parseInt(formData.get("mileage") as string)
          : null
    const fuelType = formData.get("fuelType") as string | null
    const transmission = formData.get("transmission") as string | null
    const color = formData.get("color") as string | null
    const images = JSON.parse((formData.get("images") as string) || "[]")
    
    // Gérer les descriptions multilingues
    let description: any = null
    let descriptionIA: any = null
    
    const descriptionFr = formData.get("description_fr") as string | null
    const descriptionEn = formData.get("description_en") as string | null
    const descriptionAr = formData.get("description_ar") as string | null
    
    if (descriptionFr) {
      description = {
        fr: descriptionFr,
        en: descriptionEn || descriptionFr,
        ar: descriptionAr || descriptionFr,
      }
    }
    
    const descriptionIAFr = formData.get("descriptionIA_fr") as string | null
    const descriptionIAEn = formData.get("descriptionIA_en") as string | null
    const descriptionIAAr = formData.get("descriptionIA_ar") as string | null
    
    if (descriptionIAFr) {
      descriptionIA = {
        fr: descriptionIAFr,
        en: descriptionIAEn || descriptionIAFr,
        ar: descriptionIAAr || descriptionIAFr,
      }
    }

    // Parser pricingInfo si fourni
    let pricingInfo: PricingInfo | undefined = undefined
    const pricingInfoStr = formData.get("pricingInfo") as string | null
    if (pricingInfoStr) {
      try {
        const parsed = JSON.parse(pricingInfoStr)
        if (validatePricingInfo(parsed)) {
          pricingInfo = calculatePricing(parsed)
          // Mettre à jour price avec cifPrice pour compatibilité
          if (pricingInfo.cifPrice > 0) {
            price = pricingInfo.cifPrice
          }
        }
      } catch (error) {
        console.warn("Erreur lors du parsing de pricingInfo:", error)
      }
    }

    // Parser technicalInfo si fourni
    let technicalInfo: TechnicalInfo | undefined = undefined
    const technicalInfoStr = formData.get("technicalInfo") as string | null
    if (technicalInfoStr) {
      try {
        const parsed = JSON.parse(technicalInfoStr)
        if (validateTechnicalInfo(parsed)) {
          technicalInfo = parsed
        }
      } catch (error) {
        console.warn("Erreur lors du parsing de technicalInfo:", error)
      }
    }

    const countryOfOrigin =
      (technicalInfo as any)?.general?.countryOfOrigin ||
      (technicalInfo as any)?.countryOfOrigin ||
      undefined

    // Parser media (MediaItem[]) si fourni
    let mediaItems: MediaItem[] = []
    const mediaStr = formData.get("media") as string | null
    if (mediaStr) {
      try {
        const parsed = JSON.parse(mediaStr)
        if (Array.isArray(parsed)) {
          mediaItems = parsed.filter(item => validateMediaItem(item))
        }
      } catch (error) {
        console.warn("Erreur lors du parsing de media:", error)
        // Fallback sur images legacy
        if (Array.isArray(images) && images.length > 0) {
          mediaItems = parseMediaItems(images)
        }
      }
    } else if (Array.isArray(images) && images.length > 0) {
      // Fallback sur images legacy
      mediaItems = parseMediaItems(images)
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        brand,
        model,
        year,
        price,
        currency,
        mileage,
        fuelType,
        transmission,
        color,
        condition,
        images: mediaItems.length > 0 ? (mediaItems as any) : (images as any),
        pricingInfo: pricingInfo ? (pricingInfo as any) : undefined,
        technicalInfo: technicalInfo ? (technicalInfo as any) : undefined,
        countryOfOrigin: countryOfOrigin || null,
        description,
        descriptionIA,
        status: VehicleStatus.AVAILABLE,
      },
    })

    await setVehicleShowPrices(vehicle.id, showPrices)

    revalidatePath("/trading/vehicles")
    return { success: true, vehicle }
  } catch (error) {
    console.error("Error creating vehicle:", error)
    return { error: "Erreur lors de la création du véhicule" }
  }
}

export async function updateVehicle(id: string, formData: FormData) {
  try {
    const session = await auth()

    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "AGENT")) {
      return { error: "Non autorisé" }
    }

    const updateData: any = {}

    if (formData.get("brand")) updateData.brand = formData.get("brand")
    if (formData.get("model")) updateData.model = formData.get("model")
    if (formData.get("year")) updateData.year = parseInt(formData.get("year") as string)
    if (formData.get("status")) updateData.status = formData.get("status") as VehicleStatus
    if (formData.get("condition")) updateData.condition = formData.get("condition") as string

    let nextShowPrices: boolean | undefined
    if (formData.get("showPricesField") === "1") {
      nextShowPrices = formData.get("showPrices") === "true"
    }
    
    // Parser pricingInfo si fourni
    const pricingInfoStr = formData.get("pricingInfo") as string | null
    if (pricingInfoStr) {
      try {
        const parsed = JSON.parse(pricingInfoStr)
        if (validatePricingInfo(parsed)) {
          const calculated = calculatePricing(parsed)
          updateData.pricingInfo = calculated as any
          // Mettre à jour price avec cifPrice pour compatibilité
          if (calculated.cifPrice > 0) {
            updateData.price = calculated.cifPrice
          }
        }
      } catch (error) {
        console.warn("Erreur lors du parsing de pricingInfo:", error)
      }
    } else if (formData.get("price")) {
      // Fallback sur price direct si pricingInfo non fourni
      updateData.price = parseFloat(formData.get("price") as string)
    }

    // Parser technicalInfo si fourni
    const technicalInfoStr = formData.get("technicalInfo") as string | null
    if (technicalInfoStr) {
      try {
        const parsed = JSON.parse(technicalInfoStr)
        if (validateTechnicalInfo(parsed)) {
          updateData.technicalInfo = parsed as any
          const origin =
            (parsed as any)?.general?.countryOfOrigin ||
            (parsed as any)?.countryOfOrigin
          if (origin) {
            updateData.countryOfOrigin = origin
          }
        }
      } catch (error) {
        console.warn("Erreur lors du parsing de technicalInfo:", error)
      }
    }

    // Parser media (MediaItem[]) si fourni
    const mediaStr = formData.get("media") as string | null
    if (mediaStr) {
      try {
        const parsed = JSON.parse(mediaStr)
        if (Array.isArray(parsed)) {
          const mediaItems = parsed.filter(item => validateMediaItem(item))
          updateData.images = mediaItems.length > 0 ? (mediaItems as any) : undefined
        }
      } catch (error) {
        console.warn("Erreur lors du parsing de media:", error)
      }
    } else if (formData.get("images")) {
      // Fallback sur images legacy
      const images = JSON.parse(formData.get("images") as string)
      updateData.images = parseMediaItems(images) as any
    }
    
    // Gérer les descriptions multilingues
    const descriptionFr = formData.get("description_fr") as string | null
    if (descriptionFr) {
      const descriptionEn = formData.get("description_en") as string | null
      const descriptionAr = formData.get("description_ar") as string | null
      updateData.description = {
        fr: descriptionFr,
        en: descriptionEn || descriptionFr,
        ar: descriptionAr || descriptionFr,
      }
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: updateData,
    })

    if (nextShowPrices !== undefined) {
      await setVehicleShowPrices(id, nextShowPrices)
    }

    revalidatePath("/trading/vehicles")
    revalidatePath(`/trading/vehicles/${id}`)
    return { success: true, vehicle }
  } catch (error) {
    console.error("Error updating vehicle:", error)
    return { error: "Erreur lors de la mise à jour du véhicule" }
  }
}

export async function uploadVehicleImage(formData: FormData) {
  try {
    const user = await getSessionUser()
    const file = formData.get("file") as File
    const vehicleId = formData.get("vehicleId") as string | null

    if (!file) {
      return { success: false, error: "Aucun fichier fourni" }
    }

    // Validation du fichier
    const maxSize = 5 * 1024 * 1024 // 5 MB
    if (file.size > maxSize) {
      return { success: false, error: "Le fichier est trop volumineux (max 5 MB)" }
    }

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      return { success: false, error: "Type de fichier non autorisé. Formats acceptés : JPG, PNG, WEBP" }
    }

    // Déterminer le business unit
    let businessUnit: BusinessUnit = BusinessUnit.TRADING
    let channel: VehicleChannel | null = null
    if (vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
      if (vehicle) {
        businessUnit = vehicle.businessUnit
        channel = vehicle.channel
      }
    }

    await assertVehicleMediaPermission(user.id, businessUnit, channel)

    // Si on met à jour un véhicule existant, supprimer l'ancienne image
    if (vehicleId) {
      const existingVehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
      if (existingVehicle?.images) {
        const images = existingVehicle.images as any
        if (Array.isArray(images) && images.length > 0 && images[0] && images[0].includes('blob.vercel-storage.com')) {
          try {
            await deleteFromBlob(images[0])
            console.log(`✓ Ancienne image supprimée du blob storage: ${images[0]}`)
          } catch (deleteError: any) {
            console.warn(`⚠️  Erreur lors de la suppression de l'ancienne image:`, deleteError.message)
            // Continuer même si la suppression échoue
          }
        }
      }
    }

    const { file: optimizedFile, meta } = await optimizeVehicleImageFile(file)
    const timestamp = Date.now()
    const fileName = `vehicle-${timestamp}.webp`
    const blobPathPrefix = "TRADING_ENT/vehicles"
    const blob = await uploadToBlob(fileName, optimizedFile, {
      access: "public",
      pathPrefix: blobPathPrefix,
      addRandomSuffix: true,
    })
    console.log(
      `✓ Image véhicule optimisée: ${(meta.originalBytes / 1024).toFixed(0)} KB → ${(meta.optimizedBytes / 1024).toFixed(0)} KB (${meta.width}x${meta.height})`
    )

    // Si on met à jour un véhicule existant, mettre à jour l'URL de l'image
    if (vehicleId) {
      await prisma.vehicle.update({
        where: { id: vehicleId },
        data: { images: [blob.url] as any },
      })
      revalidatePath('/trading/vehicles')
      revalidatePath(`/admin/trading/vehicles/${vehicleId}`)
    }

    return { success: true, url: blob.url }
  } catch (error: any) {
    console.error('Error uploading vehicle image:', error)
    return { success: false, error: error.message || "Erreur lors de l'upload de l'image" }
  }
}

export async function deleteVehicleImage(vehicleId: string) {
  try {
    const user = await getSessionUser()
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
    
    if (!vehicle) {
      return { success: false, error: "Véhicule introuvable" }
    }

    await assertVehicleMediaPermission(user.id, vehicle.businessUnit, vehicle.channel)

    // Supprimer l'image du blob storage si elle existe
    if (vehicle.images) {
      const images = vehicle.images as any
      if (Array.isArray(images) && images.length > 0 && images[0] && images[0].includes('blob.vercel-storage.com')) {
        try {
          await deleteFromBlob(images[0])
          console.log(`✓ Image supprimée du blob storage: ${images[0]}`)
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
          return { success: false, error: deleteError.message || "Erreur lors de la suppression de l'image" }
        }
      }
    }

    // Mettre à jour le véhicule pour supprimer l'URL de l'image
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { images: [] as any },
    })

    revalidatePath('/trading/vehicles')
    revalidatePath(`/admin/trading/vehicles/${vehicleId}`)
    return { success: true }
  } catch (error: any) {
    console.error('Error deleting vehicle image:', error)
    return { success: false, error: error.message || "Erreur lors de la suppression de l'image" }
  }
}

// ============================================================================
// NOUVELLES FONCTIONS POUR GESTION MULTI-MÉDIAS
// ============================================================================

export async function uploadVehicleMedia(formData: FormData) {
  try {
    const user = await getSessionUser()
    const file = formData.get("file") as File
    const mediaType = formData.get("type") as string
    const vehicleId = formData.get("vehicleId") as string | null

    if (!file) {
      return { success: false, error: "Aucun fichier fourni" }
    }

    const isVideo = mediaType === 'video' || file.type.startsWith('video/')
    const isImage = mediaType === 'image' || file.type.startsWith('image/')

    if (!isImage && !isVideo) {
      return { success: false, error: "Type de fichier non autorisé. Formats acceptés : Images (JPG, PNG, WEBP) ou Vidéos (MP4, MOV)" }
    }

    // Validation de la taille
    const maxSize = isVideo ? 100 * 1024 * 1024 : 5 * 1024 * 1024 // 100MB pour vidéos, 5MB pour images
    if (file.size > maxSize) {
      return { success: false, error: `Le fichier est trop volumineux (max ${isVideo ? '100 MB' : '5 MB'})` }
    }

    // Validation des formats
    if (isImage) {
      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
      if (!allowedTypes.includes(file.type)) {
        return { success: false, error: "Type de fichier non autorisé. Formats acceptés : JPG, PNG, WEBP" }
      }
    } else {
      const allowedTypes = ["video/mp4", "video/quicktime", "video/x-msvideo"]
      if (!allowedTypes.includes(file.type)) {
        return { success: false, error: "Type de fichier non autorisé. Formats acceptés : MP4, MOV" }
      }
    }
    const media = await checkMediaFile(file, isImage ? "image" : "video", maxSize)
    if ("error" in media) {
      return { success: false, error: media.error }
    }

    // Déterminer le business unit
    let businessUnit: BusinessUnit = BusinessUnit.TRADING
    let channel: VehicleChannel | null = null
    if (vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
      if (vehicle) {
        businessUnit = vehicle.businessUnit
        channel = vehicle.channel
      }
    } else if (String(formData.get("businessUnit") || "") === "AMEN") {
      businessUnit = BusinessUnit.AMEN
    }

    await assertVehicleMediaPermission(user.id, businessUnit, channel)

    // Upload du fichier (images compressées en WebP)
    const timestamp = Date.now()
    let uploadFile: File = file
    let fileName = `vehicle-${isVideo ? "video" : "image"}-${timestamp}.${media.extension}`

    if (isImage) {
      const { file: optimizedFile, meta } = await optimizeVehicleImageFile(file)
      uploadFile = optimizedFile
      fileName = `vehicle-image-${timestamp}.webp`
      console.log(
        `✓ Image véhicule optimisée: ${(meta.originalBytes / 1024).toFixed(0)} KB → ${(meta.optimizedBytes / 1024).toFixed(0)} KB (${meta.width}x${meta.height})`
      )
    }

    const blobPathPrefix =
      businessUnit === BusinessUnit.AMEN ? "AMEN_CARS/vehicles" : "TRADING_ENT/vehicles"
    const blob = await uploadToBlob(fileName, uploadFile, {
      access: "public",
      pathPrefix: blobPathPrefix,
      addRandomSuffix: true,
    })

    // Générer thumbnail pour vidéos (pour l'instant, on retourne null - sera implémenté plus tard)
    let thumbnailUrl: string | undefined = undefined
    if (isVideo) {
      // TODO: Implémenter génération thumbnail vidéo
      // thumbnailUrl = await generateVideoThumbnail(blob.url)
    }

    // Créer MediaItem — première image = principale ; sinon non principale
    const existingVehicle = vehicleId ? await prisma.vehicle.findUnique({ where: { id: vehicleId } }) : null
    const existingMedia = existingVehicle?.images ? parseMediaItems(existingVehicle.images) : []
    const maxOrder = existingMedia.length > 0 ? Math.max(...existingMedia.map(m => m.order)) : -1
    const hasPrimaryImage = existingMedia.some((m) => m.type === "image" && m.isPrimary)
    const isFirstImage = isImage && !existingMedia.some((m) => m.type === "image")

    const mediaItem: MediaItem = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      type: isVideo ? 'video' : 'image',
      url: blob.url,
      thumbnail: thumbnailUrl,
      order: maxOrder + 1,
      isPrimary: isFirstImage || (isImage && !hasPrimaryImage && existingMedia.length === 0),
    }

    // Si on met à jour un véhicule existant, ajouter le média
    if (vehicleId) {
      const updatedMedia = ensurePrimaryMedia([...existingMedia, mediaItem])
      await prisma.vehicle.update({
        where: { id: vehicleId },
        data: { images: updatedMedia as any },
      })
      await syncLinkedVersionMedia(vehicleId, updatedMedia)
      revalidateVehiclePublicPaths(vehicleId)
      return { success: true, media: updatedMedia.find((m) => m.id === mediaItem.id) || mediaItem }
    }

    return { success: true, media: mediaItem }
  } catch (error: any) {
    console.error('Error uploading vehicle media:', error)
    return { success: false, error: error.message || "Erreur lors de l'upload du média" }
  }
}

export async function deleteVehicleMedia(vehicleId: string, mediaId: string) {
  try {
    const user = await getSessionUser()
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
    
    if (!vehicle) {
      return { success: false, error: "Véhicule introuvable" }
    }

    await assertVehicleMediaPermission(user.id, vehicle.businessUnit, vehicle.channel)

    const existingMedia = parseMediaItems(vehicle.images)
    const mediaToDelete = existingMedia.find(m => m.id === mediaId)

    if (!mediaToDelete) {
      return { success: false, error: "Média introuvable" }
    }

    // Supprimer du blob storage
    try {
      await deleteFromBlob(mediaToDelete.url)
      if (mediaToDelete.thumbnail) {
        await deleteFromBlob(mediaToDelete.thumbnail)
      }
    } catch (deleteError: any) {
      console.warn(`⚠️  Erreur lors de la suppression du média du blob:`, deleteError.message)
    }

    // Mettre à jour le véhicule — si une seule image reste, elle devient principale
    const updatedMedia = ensurePrimaryMedia(
      existingMedia
        .filter((m) => m.id !== mediaId)
        .map((m, index) => ({ ...m, order: index }))
    )

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { images: updatedMedia as any },
    })
    await syncLinkedVersionMedia(vehicleId, updatedMedia)

    revalidateVehiclePublicPaths(vehicleId)
    return { success: true }
  } catch (error: any) {
    console.error('Error deleting vehicle media:', error)
    return { success: false, error: error.message || "Erreur lors de la suppression du média" }
  }
}

export async function reorderVehicleMedia(vehicleId: string, mediaIds: string[]) {
  try {
    const user = await getSessionUser()
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
    
    if (!vehicle) {
      return { success: false, error: "Véhicule introuvable" }
    }

    await assertVehicleMediaPermission(user.id, vehicle.businessUnit, vehicle.channel)

    const existingMedia = parseMediaItems(vehicle.images)
    const mediaMap = new Map(existingMedia.map(m => [m.id, m]))

    // Réorganiser selon l'ordre fourni
    const reorderedMedia = mediaIds
      .map((id, index) => {
        const media = mediaMap.get(id)
        return media ? { ...media, order: index } : null
      })
      .filter((m): m is MediaItem => m !== null)

    // Ajouter les médias non listés à la fin
    const remainingIds = new Set(mediaIds)
    existingMedia.forEach(media => {
      if (!remainingIds.has(media.id)) {
        reorderedMedia.push({ ...media, order: reorderedMedia.length })
      }
    })

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { images: reorderedMedia as any },
    })
    await syncLinkedVersionMedia(vehicleId, reorderedMedia)

    revalidateVehiclePublicPaths(vehicleId)
    return { success: true }
  } catch (error: any) {
    console.error('Error reordering vehicle media:', error)
    return { success: false, error: error.message || "Erreur lors de la réorganisation des médias" }
  }
}

export async function setPrimaryMedia(vehicleId: string, mediaId: string) {
  try {
    const user = await getSessionUser()
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
    
    if (!vehicle) {
      return { success: false, error: "Véhicule introuvable" }
    }

    await assertVehicleMediaPermission(user.id, vehicle.businessUnit, vehicle.channel)

    const existingMedia = parseMediaItems(vehicle.images)
    const target = existingMedia.find((m) => m.id === mediaId)
    if (!target) {
      return { success: false, error: "Média introuvable" }
    }
    if (target.type !== "image") {
      return { success: false, error: "Seule une image peut être définie comme principale (catalogue)" }
    }

    const updatedMedia = ensurePrimaryMedia(
      existingMedia.map((m) => ({
        ...m,
        isPrimary: m.id === mediaId,
      }))
    )

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { images: updatedMedia as any },
    })
    await syncLinkedVersionMedia(vehicleId, updatedMedia)

    revalidateVehiclePublicPaths(vehicleId)
    return { success: true }
  } catch (error: any) {
    console.error('Error setting primary media:', error)
    return { success: false, error: error.message || "Erreur lors de la définition de l'image principale" }
  }
}

export async function generateVideoThumbnail(videoUrl: string): Promise<string | null> {
  try {
    // TODO: Implémenter génération thumbnail depuis vidéo
    // Pour l'instant, retourner null
    // Options possibles :
    // 1. Utiliser un service externe (FFmpeg via API)
    // 2. Utiliser une bibliothèque Node.js pour extraire une frame
    // 3. Générer côté client avec HTML5 Video + Canvas
    console.warn("Génération de thumbnail vidéo non encore implémentée")
    return null
  } catch (error: any) {
    console.error('Error generating video thumbnail:', error)
    return null
  }
}

/**
 * Définit la version principale affichée (catalogue + héritage photos).
 */
export async function setVehiclePrimaryVersion(
  vehicleId: string,
  versionId: string | null
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } })
    if (!vehicle) return { success: false, error: "Véhicule introuvable" }

    let versionName: string | null = null
    let versionImages: any = undefined

    if (versionId) {
      const version = await prisma.vehicleVersion.findUnique({
        where: { id: versionId },
      })
      if (!version) return { success: false, error: "Version introuvable" }
      versionName = version.version
      const imgs = parseMediaItems(version.images)
      if (imgs.length > 0) {
        versionImages = ensurePrimaryMedia(imgs)
      }
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        version: versionName,
        ...(versionId
          ? { versionRef: { connect: { id: versionId } } }
          : { versionRef: { disconnect: true } }),
        ...(versionImages !== undefined ? { images: versionImages } : {}),
      },
    })

    revalidatePath(`/admin/trading/vehicles/${vehicleId}`)
    revalidatePath(`/trading/vehicles/${vehicleId}`)
    revalidatePath("/trading/vehicles/neuf")
    revalidatePath("/admin/trading/vehicles")

    return { success: true }
  } catch (error: any) {
    console.error("Error setting primary version:", error)
    return { success: false, error: error.message || "Erreur" }
  }
}

/**
 * Affiche ou masque les prix de tous les véhicules Tritonis (TRADING) en une seule action.
 */
export async function setAllTradingVehiclesShowPrices(showPrices: boolean) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    // SQL brut : fiable même si le client Prisma local est obsolète (EPERM sous Windows).
    const result = await prisma.$executeRaw`
      UPDATE vehicles
      SET showPrices = ${showPrices ? 1 : 0},
          updatedAt = NOW(3)
      WHERE businessUnit = 'TRADING'
    `

    revalidatePath("/", "layout")
    revalidatePath("/trading")
    revalidatePath("/trading/vehicles")
    revalidatePath("/trading/vehicles/neuf")
    revalidatePath("/trading/vehicles/occasion")
    revalidatePath("/admin/trading/vehicles")
    revalidatePath("/admin/trading/vehicles/neuf")
    revalidatePath("/admin/trading/vehicles/occasion")
    revalidateTag("trading-featured-vehicles")

    return { success: true, count: Number(result), showPrices }
  } catch (error: any) {
    console.error("Error bulk updating showPrices:", error)
    return { success: false, error: error.message || "Erreur lors de la mise à jour des prix" }
  }
}
