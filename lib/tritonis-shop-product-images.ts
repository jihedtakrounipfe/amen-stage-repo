import { prisma } from "@/lib/prisma"

type ImageRow = {
  id: string
  productId: string
  url: string
  alt: string | null
  sortOrder: number
  createdAt: Date
}

export async function listTritonisProductImages(productId: string): Promise<ImageRow[]> {
  return prisma.tritonisShopProductImage.findMany({
    where: { productId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  })
}

export async function getTritonisProductImageMaxSort(productId: string): Promise<number> {
  const last = await prisma.tritonisShopProductImage.findFirst({
    where: { productId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  })
  return last?.sortOrder ?? -1
}

export async function createTritonisProductImage(data: {
  productId: string
  url: string
  sortOrder: number
}) {
  return prisma.tritonisShopProductImage.create({ data })
}

export async function getTritonisProductImageById(imageId: string): Promise<ImageRow | null> {
  return prisma.tritonisShopProductImage.findUnique({ where: { id: imageId } })
}

export async function deleteTritonisProductImageRow(imageId: string) {
  return prisma.tritonisShopProductImage.delete({ where: { id: imageId } })
}

export async function syncTritonisShopPrimaryImage(productId: string) {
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

export async function countTritonisProductImages(productId: string) {
  return prisma.tritonisShopProductImage.count({ where: { productId } })
}

/** Si la galerie est vide mais `imageUrl` pointe déjà vers Blob, crée la ligne galerie. */
export async function ensureTritonisLegacyImageInGallery(productId: string): Promise<ImageRow[]> {
  let rows = await listTritonisProductImages(productId)
  if (rows.length) return rows

  const product = await prisma.tritonisShopProduct.findUnique({
    where: { id: productId },
    select: { imageUrl: true },
  })
  const url = product?.imageUrl?.trim()
  if (!url || !url.includes("blob.vercel-storage.com")) return rows

  await createTritonisProductImage({ productId, url, sortOrder: 0 })
  rows = await listTritonisProductImages(productId)
  return rows
}
