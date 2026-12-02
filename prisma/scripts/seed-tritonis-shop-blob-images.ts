import { PrismaClient } from "@prisma/client"
import { uploadToBlob } from "../../lib/vercel-blob"
import { optimizeVehicleImage } from "../../lib/optimize-image"

const prisma = new PrismaClient()
const BLOB_PREFIX = "TRITONIS_ENT/shop/products"

function isBlobUrl(url: string) {
  return url.includes("blob.vercel-storage.com")
}

async function downloadImage(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) {
    throw new Error(`Download failed ${url}: ${response.status}`)
  }
  return Buffer.from(await response.arrayBuffer())
}

async function ensureGalleryRow(productId: string, url: string, sortOrder = 0) {
  const existing = await prisma.tritonisShopProductImage.findFirst({
    where: { productId, url },
    select: { id: true },
  })
  if (existing) return
  await prisma.tritonisShopProductImage.create({
    data: { productId, url, sortOrder },
  })
}

async function syncPrimary(productId: string) {
  const first = await prisma.tritonisShopProductImage.findFirst({
    where: { productId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { url: true },
  })
  await prisma.tritonisShopProduct.update({
    where: { id: productId },
    data: { imageUrl: first?.url ?? null },
  })
}

async function main() {
  const products = await prisma.tritonisShopProduct.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, imageUrl: true },
  })

  if (!products.length) {
    console.log("Aucun produit — exécutez d’abord: npm run db:seed:tritonis-shop")
    return
  }

  let uploaded = 0
  let migrated = 0
  let skipped = 0

  for (const product of products) {
    const galleryCount = await prisma.tritonisShopProductImage.count({
      where: { productId: product.id },
    })

    if (galleryCount > 0) {
      await syncPrimary(product.id)
      console.log(`OK gallery ${product.id} (${galleryCount})`)
      skipped += 1
      continue
    }

    const sourceUrl = product.imageUrl?.trim()
    if (!sourceUrl) {
      console.warn(`skip ${product.id} (pas d’image — uploadez depuis l’admin)`)
      skipped += 1
      continue
    }

    if (isBlobUrl(sourceUrl)) {
      await ensureGalleryRow(product.id, sourceUrl, 0)
      await syncPrimary(product.id)
      console.log(`migrated blob → gallery ${product.id}`)
      migrated += 1
      continue
    }

    // URLs externes (ex. Unsplash) : télécharger → Blob → galerie
    if (/^https?:\/\//i.test(sourceUrl)) {
      console.log(`→ hotlink → blob ${product.id}`)
      try {
        const input = await downloadImage(sourceUrl)
        const optimized = await optimizeVehicleImage(input, { maxWidth: 1400, quality: 82 })
        const blob = await uploadToBlob(
          `${product.id}-${Date.now().toString(36)}.webp`,
          new Blob([new Uint8Array(optimized.buffer)], { type: "image/webp" }),
          {
            access: "public",
            pathPrefix: BLOB_PREFIX,
            addRandomSuffix: true,
          },
        )
        await ensureGalleryRow(product.id, blob.url, 0)
        await syncPrimary(product.id)
        console.log(`  ${product.id} → ${blob.url}`)
        uploaded += 1
      } catch (error) {
        console.error(`  ✗ ${product.id}:`, error instanceof Error ? error.message : error)
        skipped += 1
      }
      continue
    }

    console.warn(`skip ${product.id} (URL non supportée: ${sourceUrl.slice(0, 60)})`)
    skipped += 1
  }

  console.log(
    `Blob Tritonis Shop terminé — ${uploaded} uploadés, ${migrated} migrés, ${skipped} ignorés.`,
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
