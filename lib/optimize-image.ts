export const VEHICLE_IMAGE_MAX_WIDTH = 1920
export const VEHICLE_IMAGE_QUALITY = 80
/** ~60 Mpx (capteurs photo 48–50 Mpx acceptés) : au-delà, image refusée avant décodage complet. */
export const MAX_INPUT_PIXELS = 60_000_000
export const SHARP_INPUT_OPTIONS = { failOn: "none", limitInputPixels: MAX_INPUT_PIXELS } as const

export type OptimizedVehicleImage = {
  buffer: Buffer
  contentType: "image/webp"
  extension: "webp"
  width: number
  height: number
  originalBytes: number
  optimizedBytes: number
}

/**
 * Redimensionne et compresse une image véhicule en WebP
 * (max 1920px de large, qualité 80, métadonnées retirées).
 */
function toNodeBuffer(input: Buffer | Uint8Array | ArrayBuffer): Buffer {
  if (Buffer.isBuffer(input)) return input
  if (input instanceof ArrayBuffer) return Buffer.from(new Uint8Array(input))
  return Buffer.from(input.buffer, input.byteOffset, input.byteLength)
}

async function getSharp() {
  // Import dynamique : évite de charger le binaire natif pendant
  // "Collecting page data" (Next build), où sharp doit cibler linux-x64.
  const sharpModule = await import("sharp")
  return sharpModule.default
}

export async function optimizeVehicleImage(
  input: Buffer | Uint8Array | ArrayBuffer,
  options?: {
    maxWidth?: number
    quality?: number
  }
): Promise<OptimizedVehicleImage> {
  const maxWidth = options?.maxWidth ?? VEHICLE_IMAGE_MAX_WIDTH
  const quality = options?.quality ?? VEHICLE_IMAGE_QUALITY
  const buffer = toNodeBuffer(input)
  const sharp = await getSharp()

  const pipeline = sharp(buffer, SHARP_INPUT_OPTIONS)
    .rotate()
    .resize({
      width: maxWidth,
      withoutEnlargement: true,
      fit: "inside",
    })
    .webp({ quality, effort: 4 })

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true })

  return {
    buffer: data,
    contentType: "image/webp",
    extension: "webp",
    width: info.width,
    height: info.height,
    originalBytes: buffer.length,
    optimizedBytes: data.length,
  }
}

/**
 * Optimise un File navigateur / FormData et renvoie un File WebP prêt à uploader.
 */
export async function optimizeVehicleImageFile(file: File): Promise<{
  file: File
  meta: OptimizedVehicleImage
}> {
  const arrayBuffer = await file.arrayBuffer()
  const meta = await optimizeVehicleImage(arrayBuffer)
  const baseName = file.name.replace(/\.[^.]+$/, "") || "vehicle-image"
  const optimized = new File(
    [new Uint8Array(meta.buffer)],
    `${baseName}.webp`,
    {
      type: meta.contentType,
      lastModified: Date.now(),
    }
  )
  return { file: optimized, meta }
}

export const SHOP_GALLERY_MAX_WIDTH = 1200
export const SHOP_GALLERY_THUMB_WIDTH = 640

/** Variantes WebP pour la galerie shop (plein format + recadrages). */
export async function optimizeShopGalleryVariants(input: Buffer | Uint8Array | ArrayBuffer) {
  const buffer = toNodeBuffer(input)
  const sharp = await getSharp()
  const meta = await sharp(buffer, SHARP_INPUT_OPTIONS).metadata()
  if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_INPUT_PIXELS) {
    throw new Error("Image trop grande (pixels)")
  }
  const width = meta.width ?? 1200
  const height = meta.height ?? 1200

  const main = await sharp(buffer, SHARP_INPUT_OPTIONS)
    .rotate()
    .resize({ width: SHOP_GALLERY_MAX_WIDTH, withoutEnlargement: true, fit: "inside" })
    .webp({ quality: 82, effort: 4 })
    .toBuffer()

  const thumbW = Math.min(SHOP_GALLERY_THUMB_WIDTH, width)
  const cropW = Math.max(1, Math.round(width * 0.72))
  const cropH = Math.max(1, Math.round(height * 0.72))

  const detail = await sharp(buffer, SHARP_INPUT_OPTIONS)
    .rotate()
    .extract({
      left: Math.max(0, Math.round((width - cropW) / 2)),
      top: Math.max(0, Math.round((height - cropH) / 2)),
      width: Math.min(cropW, width),
      height: Math.min(cropH, height),
    })
    .resize({ width: thumbW, withoutEnlargement: true, fit: "inside" })
    .webp({ quality: 80, effort: 4 })
    .toBuffer()

  const angle = await sharp(buffer, SHARP_INPUT_OPTIONS)
    .rotate()
    .extract({
      left: 0,
      top: 0,
      width: Math.min(Math.round(width * 0.85), width),
      height: Math.min(Math.round(height * 0.85), height),
    })
    .resize({ width: thumbW, withoutEnlargement: true, fit: "inside" })
    .webp({ quality: 80, effort: 4 })
    .toBuffer()

  return [
    { buffer: main, suffix: "main" },
    { buffer: detail, suffix: "detail" },
    { buffer: angle, suffix: "angle" },
  ]
}
