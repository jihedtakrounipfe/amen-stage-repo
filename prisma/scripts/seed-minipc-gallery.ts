/**
 * Fix Mini PC (ts-informatique-2) : 3+ images Blob en galerie pour tester la pellicule.
 * Usage: npx tsx prisma/scripts/seed-minipc-gallery.ts
 */
import { randomBytes } from "crypto"
import { PrismaClient } from "@prisma/client"
import { uploadToBlob } from "../../lib/vercel-blob"
import { optimizeVehicleImage } from "../../lib/optimize-image"

const prisma = new PrismaClient()
const PRODUCT_ID = "ts-informatique-2"
const BLOB_PREFIX = "TRITONIS_ENT/shop/products"

/** 3 angles / variantes pour la pellicule (URLs Unsplash valides) */
const SOURCES = [
  "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=1200&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?w=1200&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=1200&q=80&auto=format&fit=crop",
]

function newId() {
  return `tsi_${randomBytes(12).toString("hex")}`
}

async function downloadImage(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45_000) })
  if (!response.ok) throw new Error(`Download ${response.status}: ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

async function main() {
  const product = await prisma.tritonisShopProduct.findUnique({ where: { id: PRODUCT_ID } })
  if (!product) {
    console.error(`Produit ${PRODUCT_ID} introuvable`)
    process.exit(1)
  }

  // Clear previous gallery rows for a clean pellicule test
  await prisma.$executeRawUnsafe(
    "DELETE FROM tritonis_shop_product_images WHERE productId = ?",
    PRODUCT_ID,
  )

  const urls: string[] = []

  for (let i = 0; i < SOURCES.length; i++) {
    const source = SOURCES[i]
    console.log(`→ image ${i + 1}/${SOURCES.length}`)
    const input = await downloadImage(source)
    const optimized = await optimizeVehicleImage(input, { maxWidth: 1400, quality: 82 })
    const blob = await uploadToBlob(
      `${PRODUCT_ID}-${i + 1}-${Date.now().toString(36)}.webp`,
      new Blob([new Uint8Array(optimized.buffer)], { type: "image/webp" }),
      {
        access: "public",
        pathPrefix: BLOB_PREFIX,
        addRandomSuffix: true,
      },
    )

    await prisma.$executeRawUnsafe(
      "INSERT INTO tritonis_shop_product_images (id, productId, url, sortOrder, createdAt) VALUES (?, ?, ?, ?, NOW(3))",
      newId(),
      PRODUCT_ID,
      blob.url,
      i,
    )
    urls.push(blob.url)
    console.log(`  OK ${blob.url}`)
  }

  await prisma.tritonisShopProduct.update({
    where: { id: PRODUCT_ID },
    data: { imageUrl: urls[0] },
  })

  console.log(`Mini PC : ${urls.length} images en galerie. Principale = ${urls[0]}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
