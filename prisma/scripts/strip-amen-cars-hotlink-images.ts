import { PrismaClient, BusinessUnit } from "@prisma/client"

const prisma = new PrismaClient()

function isHosted(url: unknown) {
  if (typeof url !== "string" || !url) return false
  if (url.startsWith("/")) return true
  try {
    return new URL(url).hostname.endsWith("public.blob.vercel-storage.com")
  } catch {
    return false
  }
}

async function main() {
  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.AMEN, condition: "occasion" },
    select: { id: true, brand: true, model: true, images: true },
  })

  let cleaned = 0
  for (const vehicle of vehicles) {
    const raw = vehicle.images
    const list = Array.isArray(raw) ? raw : []
    const kept = list.filter((item) => {
      if (!item || typeof item !== "object") return false
      const url = (item as { url?: unknown }).url
      return isHosted(url)
    })
    if (JSON.stringify(kept) === JSON.stringify(list)) continue
    await prisma.vehicle.update({
      where: { id: vehicle.id },
      data: { images: kept },
    })
    cleaned += 1
    console.log(`Nettoyé ${vehicle.brand} ${vehicle.model}`)
  }
  console.log(`Amen Cars: ${cleaned} fiche(s) sans URL Unsplash.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
