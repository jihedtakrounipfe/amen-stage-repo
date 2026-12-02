import fs from "node:fs"
import path from "node:path"
import { PrismaClient, BusinessUnit } from "@prisma/client"
import { optimizeVehicleImage } from "../../lib/optimize-image"

const prisma = new PrismaClient()
const STOCK_DIR = path.join(process.cwd(), "public", "cars", "stock")

const SOURCES: Array<{ brand: string; model: string; url: string }> = [
  { brand: "Peugeot", model: "208", url: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Volkswagen", model: "Golf", url: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Kia", model: "Sportage", url: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Renault", model: "Clio", url: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Hyundai", model: "Tucson", url: "https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Mercedes", model: "Classe A", url: "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1600&q=80&auto=format&fit=crop" },
  { brand: "Toyota", model: "Corolla", url: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=1600&q=80&auto=format&fit=crop" },
  { brand: "BMW", model: "Serie 3", url: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1600&q=80&auto=format&fit=crop" },
]

function slugFor(brand: string, model: string) {
  return `${brand}-${model}`.toLowerCase().replace(/\s+/g, "-")
}

async function main() {
  fs.mkdirSync(STOCK_DIR, { recursive: true })

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.AMEN, condition: "occasion" },
    select: { id: true, brand: true, model: true, images: true },
  })

  for (const vehicle of vehicles) {
    const current = Array.isArray(vehicle.images) ? vehicle.images : []
    const hasPhoto = current.some((item) => {
      const url = item && typeof item === "object" ? (item as { url?: string }).url : ""
      return typeof url === "string" && url.length > 0
    })
    if (hasPhoto) {
      console.log(`Déjà une photo: ${vehicle.brand} ${vehicle.model}`)
      continue
    }

    const source = SOURCES.find(
      (row) =>
        row.brand.toLowerCase() === vehicle.brand.toLowerCase() &&
        row.model.toLowerCase() === vehicle.model.toLowerCase(),
    )
    if (!source) {
      console.log(`Pas de source: ${vehicle.brand} ${vehicle.model}`)
      continue
    }

    const response = await fetch(source.url)
    if (!response.ok) {
      console.log(`Download échoué ${vehicle.brand}: ${response.status}`)
      continue
    }

    const optimized = await optimizeVehicleImage(Buffer.from(await response.arrayBuffer()))
    const slug = slugFor(vehicle.brand, vehicle.model)
    const filename = `${slug}.webp`
    fs.writeFileSync(path.join(STOCK_DIR, filename), optimized.buffer)
    const url = `/cars/stock/${filename}`

    await prisma.vehicle.update({
      where: { id: vehicle.id },
      data: {
        images: [
          {
            id: `amen-cars-${slug}`,
            type: "image",
            url,
            order: 0,
            isPrimary: true,
          },
        ],
      },
    })
    console.log(`Photo locale ${vehicle.brand} ${vehicle.model} → ${url}`)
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
