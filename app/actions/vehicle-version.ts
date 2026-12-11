"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { VehicleVersionData, validateVehicleVersionData, TechnicalInfo, PricingInfo, MediaItem, parseMediaItems, ensurePrimaryMedia } from "@/lib/vehicle-helpers"
import { extractVehicleSpecsFromDocument } from "@/lib/vehicle-import"
import { normalizeVehicleKey, vehicleKeyEquals } from "@/lib/vehicle-model-key"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { optimizeVehicleImageFile } from "@/lib/optimize-image"
import { checkMediaFile, rejectUnsafeUpload } from "@/lib/document-file-policy"
import { revalidatePath, revalidateTag } from "next/cache"

function revalidateVersionMediaPaths(versionId: string, brand?: string, model?: string) {
  revalidatePath("/admin/trading/vehicles/versions")
  revalidatePath(`/admin/trading/vehicles/versions/${versionId}`)
  revalidatePath("/admin/trading/vehicles")
  revalidatePath("/trading/vehicles")
  revalidatePath("/trading/vehicles/neuf")
  revalidatePath("/trading/vehicles/occasion")
  revalidateTag("trading-featured-vehicles")
}

/** Propage les photos de la version vers les véhicules qui l'ont comme version principale (catalogue) */
async function syncVehiclesUsingVersion(versionId: string, media: MediaItem[]) {
  const linked = await prisma.vehicle.findMany({
    where: { versionId },
    select: { id: true },
  })
  if (linked.length === 0) return

  await prisma.vehicle.updateMany({
    where: { versionId },
    data: { images: media.length > 0 ? (ensurePrimaryMedia(media) as any) : [] },
  })

  for (const v of linked) {
    revalidatePath(`/trading/vehicles/${v.id}`)
    revalidatePath(`/admin/trading/vehicles/${v.id}`)
  }
}

/** Ne supprime le fichier blob que s'il n'est plus référencé ailleurs */
async function deleteBlobIfUnused(url: string | undefined | null, exceptVersionId?: string) {
  if (!url) return

  const versions = await prisma.vehicleVersion.findMany({
    select: { id: true, images: true },
  })
  const stillUsedByVersion = versions.some((v) => {
    if (exceptVersionId && v.id === exceptVersionId) return false
    return parseMediaItems(v.images).some(
      (m) => m.url === url || m.thumbnail === url
    )
  })
  if (stillUsedByVersion) return

  const vehicles = await prisma.vehicle.findMany({
    where: exceptVersionId ? { NOT: { versionId: exceptVersionId } } : undefined,
    select: { images: true, versionId: true },
  })
  const stillUsedByVehicle = vehicles.some((v) =>
    parseMediaItems(v.images).some((m) => m.url === url || m.thumbnail === url)
  )
  if (stillUsedByVehicle) return

  try {
    await deleteFromBlob(url)
  } catch (e: any) {
    console.warn("Blob delete:", e.message)
  }
}

/**
 * Crée une nouvelle version de véhicule
 */
export async function createVehicleVersion(data: {
  brand: string
  model: string
  year?: number | null
  version: string
  description?: string
  basePrice: number
  currency?: string
  images?: MediaItem[]
  technicalInfo?: Partial<TechnicalInfo>
  pricingInfo?: Partial<PricingInfo>
  sourceDocument?: string
  importMetadata?: any
  isTemplate?: boolean
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:vehicles:create")

  // Valider les données
  const validation = validateVehicleVersionData(data)
  if (!validation.valid) {
    return {
      success: false,
      error: validation.errors.join(", "),
    }
  }

  try {
    const vehicleVersion = await prisma.vehicleVersion.create({
      data: {
        brand: normalizeVehicleKey(data.brand),
        model: normalizeVehicleKey(data.model),
        year: data.year || null,
        version: normalizeVehicleKey(data.version),
        description: data.description?.trim() || null,
        basePrice: data.basePrice,
        currency: data.currency || "USD",
        images: data.images && data.images.length > 0 ? (data.images as any) : null,
        technicalInfo: data.technicalInfo ? (data.technicalInfo as any) : null,
        pricingInfo: data.pricingInfo ? (data.pricingInfo as any) : null,
        sourceDocument: data.sourceDocument || null,
        importedAt: data.sourceDocument ? new Date() : null,
        importMetadata: data.importMetadata ? (data.importMetadata as any) : null,
        isTemplate: data.isTemplate || false,
        isActive: true,
      },
    })

    revalidatePath("/admin/trading/vehicles/versions")
    revalidatePath("/admin/trading/vehicles/new")
    revalidatePath("/admin/trading/vehicles")

    return {
      success: true,
      data: vehicleVersion,
    }
  } catch (error: any) {
    // Gérer l'erreur de contrainte unique
    if (error.code === "P2002") {
      return {
        success: false,
        error: "Une version avec cette combinaison (marque, modèle, version, année) existe déjà",
      }
    }

    console.error("Error creating vehicle version:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la création de la version",
    }
  }
}

/**
 * Met à jour une version de véhicule
 */
export async function updateVehicleVersion(
  id: string,
  data: {
    brand?: string
    model?: string
    year?: number | null
    version?: string
    description?: string
    basePrice?: number
    currency?: string
    images?: MediaItem[]
    technicalInfo?: Partial<TechnicalInfo>
    pricingInfo?: Partial<PricingInfo>
    sourceDocument?: string
    importMetadata?: any
    isActive?: boolean
    isTemplate?: boolean
  }
) {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:vehicles:update")

  try {
    // Vérifier que la version existe
    const existing = await prisma.vehicleVersion.findUnique({
      where: { id },
    })

    if (!existing) {
      return {
        success: false,
        error: "Version non trouvée",
      }
    }

    // Préparer les données de mise à jour
    const updateData: any = {}
    
    if (data.brand !== undefined) updateData.brand = normalizeVehicleKey(data.brand)
    if (data.model !== undefined) updateData.model = normalizeVehicleKey(data.model)
    if (data.year !== undefined) updateData.year = data.year || null
    if (data.version !== undefined) updateData.version = normalizeVehicleKey(data.version)
    if (data.description !== undefined) updateData.description = data.description?.trim() || null
    if (data.basePrice !== undefined) updateData.basePrice = data.basePrice
    if (data.currency !== undefined) updateData.currency = data.currency
    if (data.images !== undefined) {
      updateData.images = data.images.length > 0 ? (data.images as any) : null
    }
    if (data.technicalInfo !== undefined) updateData.technicalInfo = data.technicalInfo ? (data.technicalInfo as any) : null
    if (data.pricingInfo !== undefined) updateData.pricingInfo = data.pricingInfo ? (data.pricingInfo as any) : null
    if (data.sourceDocument !== undefined) updateData.sourceDocument = data.sourceDocument || null
    if (data.importMetadata !== undefined) updateData.importMetadata = data.importMetadata ? (data.importMetadata as any) : null
    if (data.isActive !== undefined) updateData.isActive = data.isActive
    if (data.isTemplate !== undefined) updateData.isTemplate = data.isTemplate

    const vehicleVersion = await prisma.vehicleVersion.update({
      where: { id },
      data: updateData,
    })

    if (data.images !== undefined) {
      await syncVehiclesUsingVersion(id, data.images)
    }

    revalidatePath("/admin/trading/vehicles/versions")
    revalidatePath(`/admin/trading/vehicles/versions/${id}`)
    revalidatePath("/admin/trading/vehicles/new")
    revalidatePath("/admin/trading/vehicles")
    revalidatePath("/trading/vehicles/neuf")
    revalidatePath("/trading/vehicles/occasion")

    return {
      success: true,
      data: vehicleVersion,
    }
  } catch (error: any) {
    // Gérer l'erreur de contrainte unique
    if (error.code === "P2002") {
      return {
        success: false,
        error: "Une version avec cette combinaison (marque, modèle, version, année) existe déjà",
      }
    }

    console.error("Error updating vehicle version:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la mise à jour de la version",
    }
  }
}

/**
 * Supprime une version de véhicule
 */
export async function deleteVehicleVersion(id: string) {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:vehicles:delete")

  try {
    // Vérifier si la version est utilisée par des véhicules
    const vehiclesUsingVersion = await prisma.vehicle.count({
      where: { versionId: id },
    })

    if (vehiclesUsingVersion > 0) {
      // Au lieu de supprimer, désactiver la version
      const vehicleVersion = await prisma.vehicleVersion.update({
        where: { id },
        data: { isActive: false },
      })

      revalidatePath("/admin/trading/vehicles/versions")
      revalidatePath("/admin/trading/vehicles")

      return {
        success: true,
        data: vehicleVersion,
        message: `La version est utilisée par ${vehiclesUsingVersion} véhicule(s). Elle a été désactivée au lieu d'être supprimée.`,
      }
    }

    // Supprimer la version si elle n'est pas utilisée
    await prisma.vehicleVersion.delete({
      where: { id },
    })

    revalidatePath("/admin/trading/vehicles/versions")
    revalidatePath("/admin/trading/vehicles")

    return {
      success: true,
      message: "Version supprimée avec succès",
    }
  } catch (error: any) {
    console.error("Error deleting vehicle version:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la suppression de la version",
    }
  }
}

/**
 * Affiche ou masque une version sans la supprimer.
 * Masquée = absente du catalogue client, toujours éditable en admin.
 */
export async function setVehicleVersionActive(id: string, isActive: boolean) {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:vehicles:update")

  try {
    const vehicleVersion = await prisma.vehicleVersion.update({
      where: { id },
      data: { isActive },
    })

    revalidatePath("/admin/trading/vehicles/versions")
    revalidatePath("/admin/trading/vehicles")
    revalidatePath("/trading")
    revalidateTag("trading-featured-vehicles")

    return {
      success: true,
      data: vehicleVersion,
      message: isActive
        ? "Version affichée sur le site"
        : "Version masquée du site (non supprimée)",
    }
  } catch (error: any) {
    console.error("Error toggling vehicle version visibility:", error)
    return {
      success: false,
      error: error.message || "Erreur lors du changement de visibilité",
    }
  }
}

/**
 * Récupère les versions avec filtres optionnels
 */
export async function getVehicleVersions(filters?: {
  brand?: string
  model?: string
  year?: number | null
  /** true/false = filtre ; "all" ou omis = toutes (admin) */
  isActive?: boolean | "all"
  isTemplate?: boolean
}) {
  try {
    // Admin liste : toutes les versions. Client : passer isActive: true.
    const activeFilter =
      filters?.isActive === "all" || filters?.isActive === undefined
        ? {}
        : { isActive: filters.isActive }

    let versions = await prisma.vehicleVersion.findMany({
      where: {
        ...(filters?.year !== undefined ? { year: filters.year } : {}),
        ...activeFilter,
        ...(filters?.isTemplate !== undefined ? { isTemplate: filters.isTemplate } : {}),
      },
      orderBy: [
        { brand: 'asc' },
        { model: 'asc' },
        { year: 'desc' },
        { version: 'asc' },
      ],
    })

    if (filters?.brand) {
      versions = versions.filter(v => vehicleKeyEquals(v.brand, filters.brand))
    }

    if (filters?.model) {
      const modelKey = normalizeVehicleKey(filters.model).toLowerCase()
      versions = versions.filter(v => normalizeVehicleKey(v.model).toLowerCase().includes(modelKey))
    }

    return {
      success: true,
      data: versions.map(v => ({
        id: v.id,
        brand: v.brand,
        model: v.model,
        year: v.year,
        version: v.version,
        description: v.description,
        basePrice: v.basePrice,
        currency: v.currency,
        images: parseMediaItems(v.images),
        technicalInfo: v.technicalInfo as Partial<TechnicalInfo> | null,
        pricingInfo: v.pricingInfo as Partial<PricingInfo> | null,
        sourceDocument: v.sourceDocument,
        importedAt: v.importedAt,
        importMetadata: v.importMetadata as any,
        isActive: v.isActive,
        isTemplate: v.isTemplate,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      } as VehicleVersionData)),
    }
  } catch (error: any) {
    console.error("Error fetching vehicle versions:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la récupération des versions",
      data: [],
    }
  }
}

/**
 * Récupère une version par son ID
 */
export async function getVehicleVersionById(id: string) {
  try {
    const vehicleVersion = await prisma.vehicleVersion.findUnique({
      where: { id },
      include: {
        _count: {
          select: { vehicles: true },
        },
      },
    })

    if (!vehicleVersion) {
      return {
        success: false,
        error: "Version non trouvée",
      }
    }

    return {
      success: true,
      data: {
        id: vehicleVersion.id,
        brand: vehicleVersion.brand,
        model: vehicleVersion.model,
        year: vehicleVersion.year,
        version: vehicleVersion.version,
        description: vehicleVersion.description,
        basePrice: vehicleVersion.basePrice,
        currency: vehicleVersion.currency,
        images: parseMediaItems(vehicleVersion.images),
        technicalInfo: vehicleVersion.technicalInfo as Partial<TechnicalInfo> | null,
        pricingInfo: vehicleVersion.pricingInfo as Partial<PricingInfo> | null,
        sourceDocument: vehicleVersion.sourceDocument,
        importedAt: vehicleVersion.importedAt,
        importMetadata: vehicleVersion.importMetadata as any,
        isActive: vehicleVersion.isActive,
        isTemplate: vehicleVersion.isTemplate,
        createdAt: vehicleVersion.createdAt,
        updatedAt: vehicleVersion.updatedAt,
        vehiclesCount: vehicleVersion._count.vehicles,
      } as VehicleVersionData & { vehiclesCount: number },
    }
  } catch (error: any) {
    console.error("Error fetching vehicle version:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la récupération de la version",
    }
  }
}

/**
 * Crée une version depuis un document (PDF/image) en utilisant l'IA
 */
export async function createVersionFromDocument(
  documentFile: File,
  brand: string,
  model: string,
  year: number | null,
  version: string
) {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:vehicles:create")

  try {
    const unsafe = await rejectUnsafeUpload(documentFile)
    if (unsafe) {
      return { success: false, error: unsafe }
    }

    // 1. Upload du document vers Vercel Blob
    const blob = await uploadToBlob(
      `vehicle-versions/${Date.now()}-${documentFile.name}`,
      documentFile,
      {
        access: "public",
      }
    )

    // 2. Extraire les informations avec l'IA
    const extractedData = await extractVehicleSpecsFromDocument(blob.url)

    // 3. Valider les données extraites
    if (extractedData.confidence < 0.5) {
      return {
        success: false,
        error: "Confiance d'extraction trop faible. Veuillez vérifier manuellement les données extraites.",
        extractedData,
      }
    }

    // 4. Fusionner les données extraites avec les données fournies
    const finalBrand = extractedData.brand || brand
    const finalModel = extractedData.model || model
    const finalYear = extractedData.year || year
    const finalVersion = extractedData.version || version

    // 5. Créer la version avec les données extraites
    const result = await createVehicleVersion({
      brand: finalBrand,
      model: finalModel,
      year: finalYear,
      version: finalVersion,
      basePrice: extractedData.pricingInfo?.cifPrice || 
                 extractedData.pricingInfo?.fobPrice || 
                 extractedData.pricingInfo?.exwPrice || 
                 0,
      technicalInfo: extractedData.technicalInfo,
      pricingInfo: extractedData.pricingInfo,
      sourceDocument: blob.url,
      importMetadata: {
        confidence: extractedData.confidence,
        source: documentFile.type?.includes('pdf') ? 'pdf' : 'image',
        extractedFields: extractedData.extractedFields,
        manualReview: extractedData.confidence < 0.7,
      },
    })

    if (!result.success) {
      return {
        success: false,
        error: result.error,
        extractedData,
      }
    }

    return {
      success: true,
      data: result.data,
      extractedData,
      message: extractedData.confidence < 0.7 
        ? "Version créée avec succès. Veuillez réviser les données extraites."
        : "Version créée avec succès depuis le document.",
    }
  } catch (error: any) {
    console.error("Error creating version from document:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de l'import du document",
    }
  }
}

/**
 * Duplique une version existante
 */
export async function duplicateVehicleVersion(
  sourceVersionId: string,
  newVersionName: string
) {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:vehicles:create")

  try {
    // Récupérer la version source
    const sourceVersion = await prisma.vehicleVersion.findUnique({
      where: { id: sourceVersionId },
    })

    if (!sourceVersion) {
      return {
        success: false,
        error: "Version source non trouvée",
      }
    }

    // Créer la nouvelle version avec les mêmes données mais un nouveau nom
    const duplicatedVersion = await prisma.vehicleVersion.create({
      data: {
        brand: sourceVersion.brand,
        model: sourceVersion.model,
        year: sourceVersion.year,
        version: normalizeVehicleKey(newVersionName),
        description: sourceVersion.description,
        basePrice: sourceVersion.basePrice,
        currency: sourceVersion.currency,
        images: sourceVersion.images ?? undefined,
        technicalInfo: sourceVersion.technicalInfo,
        pricingInfo: sourceVersion.pricingInfo,
        sourceDocument: null, // Ne pas dupliquer le document source
        importedAt: null,
        importMetadata: null,
        isTemplate: sourceVersion.isTemplate,
        isActive: true,
      },
    })

    revalidatePath("/admin/trading/vehicles/versions")
    revalidatePath("/admin/trading/vehicles/new")

    return {
      success: true,
      data: duplicatedVersion,
    }
  } catch (error: any) {
    // Gérer l'erreur de contrainte unique
    if (error.code === "P2002") {
      return {
        success: false,
        error: "Une version avec cette combinaison (marque, modèle, version, année) existe déjà",
      }
    }

    console.error("Error duplicating vehicle version:", error)
    return {
      success: false,
      error: error.message || "Erreur lors de la duplication de la version",
    }
  }
}

// ============================================================================
// MÉDIAS PAR VERSION
// ============================================================================

export async function uploadVersionMedia(formData: FormData) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const file = formData.get("file") as File
    const mediaType = formData.get("type") as string
    const versionId = String(formData.get("versionId") || "")

    if (!file || !versionId) {
      return { success: false, error: "Fichier ou version manquant" }
    }

    const version = await prisma.vehicleVersion.findUnique({ where: { id: versionId } })
    if (!version) return { success: false, error: "Version introuvable" }

    const isVideo = mediaType === "video" || file.type.startsWith("video/")
    const isImage = mediaType === "image" || file.type.startsWith("image/")
    if (!isImage && !isVideo) {
      return { success: false, error: "Type de fichier non autorisé" }
    }

    const maxSize = isVideo ? 100 * 1024 * 1024 : 5 * 1024 * 1024
    if (file.size > maxSize) {
      return { success: false, error: `Fichier trop volumineux (max ${isVideo ? "100 MB" : "5 MB"})` }
    }
    const media = await checkMediaFile(file, isImage ? "image" : "video", maxSize)
    if ("error" in media) {
      return { success: false, error: media.error }
    }

    const timestamp = Date.now()
    let uploadFile: File = file
    let fileName = `version-${isVideo ? "video" : "image"}-${timestamp}.${media.extension}`

    if (isImage) {
      const { file: optimizedFile, meta } = await optimizeVehicleImageFile(file)
      uploadFile = optimizedFile
      fileName = `version-image-${timestamp}.webp`
      console.log(
        `✓ Image version optimisée: ${(meta.originalBytes / 1024).toFixed(0)} KB → ${(meta.optimizedBytes / 1024).toFixed(0)} KB (${meta.width}x${meta.height})`
      )
    }

    const blob = await uploadToBlob(fileName, uploadFile, {
      access: "public",
      pathPrefix: "TRADING_ENT/vehicles",
      addRandomSuffix: true,
    })

    const existingMedia = parseMediaItems(version.images)
    const maxOrder = existingMedia.length > 0 ? Math.max(...existingMedia.map((m) => m.order)) : -1
    const isFirstImage = isImage && !existingMedia.some((m) => m.type === "image")

    const mediaItem: MediaItem = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      type: isVideo ? "video" : "image",
      url: blob.url,
      order: maxOrder + 1,
      isPrimary: isFirstImage,
    }

    const updatedMedia = ensurePrimaryMedia([...existingMedia, mediaItem])
    await prisma.vehicleVersion.update({
      where: { id: versionId },
      data: { images: updatedMedia as any },
    })
    await syncVehiclesUsingVersion(versionId, updatedMedia)
    revalidateVersionMediaPaths(versionId)

    return {
      success: true,
      media: updatedMedia.find((m) => m.id === mediaItem.id) || mediaItem,
    }
  } catch (error: any) {
    console.error("Error uploading version media:", error)
    return { success: false, error: error.message || "Erreur lors de l'upload" }
  }
}

export async function deleteVersionMedia(versionId: string, mediaId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const version = await prisma.vehicleVersion.findUnique({ where: { id: versionId } })
    if (!version) return { success: false, error: "Version introuvable" }

    const existingMedia = parseMediaItems(version.images)
    const mediaToDelete = existingMedia.find((m) => m.id === mediaId)
    if (!mediaToDelete) return { success: false, error: "Média introuvable" }

    const updatedMedia = ensurePrimaryMedia(
      existingMedia.filter((m) => m.id !== mediaId).map((m, index) => ({ ...m, order: index }))
    )

    await prisma.vehicleVersion.update({
      where: { id: versionId },
      data: { images: updatedMedia.length > 0 ? (updatedMedia as any) : null },
    })
    await syncVehiclesUsingVersion(versionId, updatedMedia)

    // Ne pas effacer le fichier s'il est encore utilisé par une autre version
    await deleteBlobIfUnused(mediaToDelete.url, versionId)
    await deleteBlobIfUnused(mediaToDelete.thumbnail, versionId)

    revalidateVersionMediaPaths(versionId)
    return { success: true, media: updatedMedia }
  } catch (error: any) {
    console.error("Error deleting version media:", error)
    return { success: false, error: error.message || "Erreur lors de la suppression" }
  }
}

export async function reorderVersionMedia(versionId: string, mediaIds: string[]) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const version = await prisma.vehicleVersion.findUnique({ where: { id: versionId } })
    if (!version) return { success: false, error: "Version introuvable" }

    const existingMedia = parseMediaItems(version.images)
    const mediaMap = new Map(existingMedia.map((m) => [m.id, m]))
    const reorderedMedia = mediaIds
      .map((id, index) => {
        const media = mediaMap.get(id)
        return media ? { ...media, order: index } : null
      })
      .filter((m): m is MediaItem => m !== null)

    const remainingIds = new Set(mediaIds)
    existingMedia.forEach((media) => {
      if (!remainingIds.has(media.id)) {
        reorderedMedia.push({ ...media, order: reorderedMedia.length })
      }
    })

    const normalized = ensurePrimaryMedia(reorderedMedia)
    await prisma.vehicleVersion.update({
      where: { id: versionId },
      data: { images: normalized as any },
    })
    await syncVehiclesUsingVersion(versionId, normalized)
    revalidateVersionMediaPaths(versionId)
    return { success: true }
  } catch (error: any) {
    console.error("Error reordering version media:", error)
    return { success: false, error: error.message || "Erreur lors de la réorganisation" }
  }
}

export async function setPrimaryVersionMedia(versionId: string, mediaId: string) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:vehicles:update")

    const version = await prisma.vehicleVersion.findUnique({ where: { id: versionId } })
    if (!version) return { success: false, error: "Version introuvable" }

    const existingMedia = parseMediaItems(version.images)
    const target = existingMedia.find((m) => m.id === mediaId)
    if (!target) return { success: false, error: "Média introuvable" }
    if (target.type !== "image") {
      return { success: false, error: "Seule une image peut être définie comme principale" }
    }

    const updatedMedia = ensurePrimaryMedia(
      existingMedia.map((m) => ({ ...m, isPrimary: m.id === mediaId }))
    )

    await prisma.vehicleVersion.update({
      where: { id: versionId },
      data: { images: updatedMedia as any },
    })
    await syncVehiclesUsingVersion(versionId, updatedMedia)
    revalidateVersionMediaPaths(versionId)
    return { success: true }
  } catch (error: any) {
    console.error("Error setting primary version media:", error)
    return { success: false, error: error.message || "Erreur" }
  }
}
