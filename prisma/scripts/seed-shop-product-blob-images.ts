import { readFile } from "node:fs/promises"
import path from "node:path"
import { PrismaClient } from "@prisma/client"
import { listShopProducts } from "../../lib/amen-shop-catalog"
import { uploadToBlob } from "../../lib/vercel-blob"
import { optimizeShopGalleryVariants } from "../../lib/optimize-image"

const prisma = new PrismaClient()
const PRODUCTS_DIR = path.join(process.cwd(), "public", "shop", "products")
const BLOB_PREFIX = "AMEN_ENT/shop/products"

async function main() {
  const products = listShopProducts()

  for (const product of products) {
    const existing = await prisma.shopProductImage.count({ where: { productId: product.id } })
    if (existing >= 3) {
      console.log(`skip ${product.id} (${existing} images)`)
      continue
    }

    const localPath = path.join(PRODUCTS_DIR, `${product.id}.jpg`)
    let input: Buffer
    try {
      input = await readFile(localPath)
    } catch {
      console.warn(`missing file ${product.id}.jpg`)
      continue
    }

    await prisma.shopProductImage.deleteMany({ where: { productId: product.id } })

    const variants = await optimizeShopGalleryVariants(input)
    let order = 0
    for (const variant of variants) {
      const uploaded = await uploadToBlob(
        `${product.id}-${variant.suffix}.webp`,
        new Blob([new Uint8Array(variant.buffer)], { type: "image/webp" }),
        {
          access: "public",
          pathPrefix: BLOB_PREFIX,
          addRandomSuffix: false,
        },
      )
      await prisma.shopProductImage.create({
        data: {
          productId: product.id,
          url: uploaded.url,
          sortOrder: order,
        },
      })
      order += 1
      console.log(`  ${product.id} → ${uploaded.url}`)
    }
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
