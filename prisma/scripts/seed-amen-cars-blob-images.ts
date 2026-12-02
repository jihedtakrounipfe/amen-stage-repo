import { PrismaClient, BusinessUnit } from "@prisma/client"
import { uploadToBlob } from "../../lib/vercel-blob"
import { optimizeVehicleImage } from "../../lib/optimize-image"

const prisma = new PrismaClient()

const SOURCES: Array<{ brand: string; model: string; url: string }> = [
  { brand: "Peugeot", model: "208", url: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Volkswagen", model: "Golf", url: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Kia", model: "Sportage", url: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Renault", model: "Clio", url: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Hyundai", model: "Tucson", url: "https://images.unsplash.com/photo-1606666285495-0c6bb6c3c0c1?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Mercedes", model: "Classe A", url: "https://images.unsplash.com/photo-1618843479313-40f8aa3b6272?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Toyota", model: "Corolla", url: "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=1600&q=80&auto=format&fit=crop" },
  { brand: "BMW", model: "Serie 3", url: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1600&q=80&auto=format&fit=crop" },
]

async function main() {
  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.AMEN, condition: "occasion" },
    select: { id: true, brand: true, model: true, images: true },
  })

  for (const vehicle of vehicles) {
    const current = Array.isArray(vehicle.images) ? vehicle.images : []
    const hasBlob = current.some((item) => {
      const url = item && typeof item === "object" ? (item as { url?: string }).url : ""
      return typeof url === "string" && url.includes("blob.vercel-storage.com")
    })
    if (hasBlob) {
      console.log(`OK blob ${vehicle.brand} ${vehicle.model}`)
      continue
    }

    const source = SOURCES.find(
      (row) =>
        row.brand.toLowerCase() === vehicle.brand.toLowerCase() &&
        row.model.toLowerCase() === vehicle.model.toLowerCase(),
    )
    if (!source) {
      console.log(`Pas de source ${vehicle.brand} ${vehicle.model}`)
      continue
    }

    const response = await fetch(source.url)
    if (!response.ok) {
      throw new Error(`Download ${vehicle.brand}: ${response.status}`)
    }
    const input = Buffer.from(await response.arrayBuffer())
    const optimized = await optimizeVehicleImage(input)
    const slug = `${vehicle.brand}-${vehicle.model}`.toLowerCase().replace(/\s+/g, "-")
    const uploaded = await uploadToBlob(
      `${slug}.webp`,
      new Blob([new Uint8Array(optimized.buffer)], { type: "image/webp" }),
      {
        access: "public",
        pathPrefix: "AMEN_CARS/vehicles",
        addRandomSuffix: true,
      },
    )

    await prisma.vehicle.update({
      where: { id: vehicle.id },
      data: {
        images: [
          {
            id: `amen-cars-${slug}`,
            type: "image",
            url: uploaded.url,
            order: 0,
            isPrimary: true,
          },
        ],
      },
    })
    console.log(`Blob ${vehicle.brand} ${vehicle.model} → ${uploaded.url}`)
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
