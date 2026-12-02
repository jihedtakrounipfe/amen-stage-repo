import { PrismaClient } from "@prisma/client"
import { SHOP_CATEGORIES, SHOP_PRODUCTS, type ShopCategory, type ShopText } from "../../lib/amen-shop-catalog"

const prisma = new PrismaClient()

function text(fr: string, en: string, ar: string): ShopText {
  return { fr, en, ar }
}

const SUBCATEGORIES: Array<{ slug: string; parentSlug: string; name: ShopText }> = [
  { slug: "smartphones", parentSlug: "telephonie", name: text("Smartphones", "Smartphones", "هواتف ذكية") },
  { slug: "ecouteurs", parentSlug: "telephonie", name: text("Écouteurs", "Earbuds", "سماعات") },
  { slug: "batteries-externes", parentSlug: "telephonie", name: text("Batteries externes", "Power banks", "بطاريات خارجية") },
  { slug: "chargeurs", parentSlug: "telephonie", name: text("Chargeurs & câbles", "Chargers & cables", "شواحن وكوابل") },
  { slug: "pc-portables", parentSlug: "informatique", name: text("PC portables", "Laptops", "حواسيب محمولة") },
  { slug: "ecrans", parentSlug: "informatique", name: text("Écrans", "Monitors", "شاشات") },
  { slug: "stockage", parentSlug: "informatique", name: text("SSD & stockage", "SSD & storage", "تخزين") },
  { slug: "claviers-souris", parentSlug: "informatique", name: text("Claviers & souris", "Keyboards & mice", "لوحات فئران") },
  { slug: "televiseurs", parentSlug: "audio-tv", name: text("Téléviseurs", "TVs", "تلفزات") },
  { slug: "barres-de-son", parentSlug: "audio-tv", name: text("Barres de son", "Soundbars", "بارات صوت") },
  { slug: "casques", parentSlug: "audio-tv", name: text("Casques", "Headphones", "سماعات رأس") },
  { slug: "enceintes", parentSlug: "audio-tv", name: text("Enceintes", "Speakers", "مكبرات") },
  { slug: "friteuses", parentSlug: "electromenager", name: text("Friteuses à air", "Air fryers", "قلايات هواء") },
  { slug: "aspirateurs", parentSlug: "electromenager", name: text("Aspirateurs", "Vacuums", "مكانس") },
  { slug: "robots-aspirateurs", parentSlug: "electromenager", name: text("Robots aspirateurs", "Robot vacuums", "مكانس روبوت") },
  { slug: "ventilateurs", parentSlug: "electromenager", name: text("Ventilateurs", "Fans", "مراوح") },
  { slug: "routeurs", parentSlug: "reseaux-securite", name: text("Routeurs", "Routers", "راوترات") },
  { slug: "cameras-ip", parentSlug: "reseaux-securite", name: text("Caméras IP", "IP cameras", "كاميرات IP") },
  { slug: "onduleurs", parentSlug: "reseaux-securite", name: text("Onduleurs", "UPS", "منظمات جهد") },
  { slug: "webcams", parentSlug: "reseaux-securite", name: text("Webcams", "Webcams", "كاميرات ويب") },
  { slug: "tablettes", parentSlug: "tablettes-gaming", name: text("Tablettes", "Tablets", "لوحيات") },
  { slug: "manettes", parentSlug: "tablettes-gaming", name: text("Manettes", "Controllers", "أذرع") },
  { slug: "eclairage", parentSlug: "tablettes-gaming", name: text("Éclairage LED", "LED lighting", "إضاءة LED") },
  { slug: "disques-externes", parentSlug: "tablettes-gaming", name: text("Disques externes", "External drives", "أقراص خارجية") },
]

const KIND_TO_SUBCATEGORY: Record<string, string> = {
  smartphone: "smartphones",
  earbuds: "ecouteurs",
  "power-bank": "batteries-externes",
  "wall-charger": "chargeurs",
  laptop: "pc-portables",
  monitor: "ecrans",
  ssd: "stockage",
  "keyboard-mouse": "claviers-souris",
  tv: "televiseurs",
  soundbar: "barres-de-son",
  headphones: "casques",
  "portable-speaker": "enceintes",
  "air-fryer": "friteuses",
  "stick-vacuum": "aspirateurs",
  "robot-vacuum": "robots-aspirateurs",
  "tower-fan": "ventilateurs",
  "wifi-router": "routeurs",
  "ip-camera": "cameras-ip",
  ups: "onduleurs",
  webcam: "webcams",
  tablet: "tablettes",
  "game-controller": "manettes",
  "led-bulb": "eclairage",
  "external-hdd": "disques-externes",
}

function childFromParent(parent: ShopCategory, slug: string, name: ShopText) {
  return {
    slug,
    parentSlug: parent.slug,
    icon: parent.icon,
    name,
    tagline: name,
    description: parent.description,
    items: parent.items,
    origins: parent.origins,
    moq: parent.moq,
    leadTime: parent.leadTime,
  }
}

async function main() {
  for (const [index, category] of SHOP_CATEGORIES.entries()) {
    await prisma.amenShopCategory.upsert({
      where: { slug: category.slug },
      update: {
        icon: category.icon,
        name: category.name,
        tagline: category.tagline,
        description: category.description,
        items: category.items,
        origins: category.origins,
        moq: category.moq,
        leadTime: category.leadTime,
        sortOrder: index,
        isActive: true,
        parentSlug: null,
      },
      create: {
        slug: category.slug,
        icon: category.icon,
        name: category.name,
        tagline: category.tagline,
        description: category.description,
        items: category.items,
        origins: category.origins,
        moq: category.moq,
        leadTime: category.leadTime,
        sortOrder: index,
        isActive: true,
        parentSlug: null,
      },
    })
    console.log(`category ${category.slug}`)
  }

  const parents = new Map(SHOP_CATEGORIES.map((category) => [category.slug, category]))
  for (const [index, sub] of SUBCATEGORIES.entries()) {
    const parent = parents.get(sub.parentSlug)
    if (!parent) throw new Error(`Parent introuvable: ${sub.parentSlug}`)
    const row = childFromParent(parent, sub.slug, sub.name)
    await prisma.amenShopCategory.upsert({
      where: { slug: sub.slug },
      update: {
        icon: row.icon,
        name: row.name,
        tagline: row.tagline,
        description: row.description,
        items: row.items,
        origins: row.origins,
        moq: row.moq,
        leadTime: row.leadTime,
        sortOrder: 100 + index,
        isActive: true,
        parentSlug: row.parentSlug,
      },
      create: {
        slug: row.slug,
        icon: row.icon,
        name: row.name,
        tagline: row.tagline,
        description: row.description,
        items: row.items,
        origins: row.origins,
        moq: row.moq,
        leadTime: row.leadTime,
        sortOrder: 100 + index,
        isActive: true,
        parentSlug: row.parentSlug,
      },
    })
    console.log(`subcategory ${sub.slug} → ${sub.parentSlug}`)
  }

  for (const [index, product] of SHOP_PRODUCTS.entries()) {
    const categorySlug = (product.kind && KIND_TO_SUBCATEGORY[product.kind]) || product.categorySlug
    const existing = await prisma.amenShopProduct.findUnique({ where: { id: product.id } })
    if (existing) {
      await prisma.amenShopProduct.update({
        where: { id: product.id },
        data: { categorySlug, kind: product.kind ?? existing.kind },
      })
      console.log(`product ${product.id} → ${categorySlug}`)
      continue
    }
    await prisma.amenShopProduct.create({
      data: {
        id: product.id,
        categorySlug,
        channel: product.channel,
        kind: product.kind ?? null,
        name: product.name,
        description: product.description,
        spec: product.spec,
        specs: product.specs,
        moq: product.moq,
        priceTnd: product.priceTnd,
        isActive: true,
        sortOrder: index,
      },
    })
    await prisma.shopProductImage.create({
      data: {
        productId: product.id,
        url: `/shop/products/${product.id}.jpg`,
        sortOrder: 0,
      },
    })
    console.log(`product ${product.id} created → ${categorySlug}`)
  }

  const onParents = await prisma.amenShopProduct.findMany({
    where: { categorySlug: { in: SHOP_CATEGORIES.map((category) => category.slug) } },
    select: { id: true, kind: true, categorySlug: true },
  })
  for (const product of onParents) {
    const next = product.kind ? KIND_TO_SUBCATEGORY[product.kind] : undefined
    if (!next || next === product.categorySlug) continue
    await prisma.amenShopProduct.update({ where: { id: product.id }, data: { categorySlug: next } })
    console.log(`reassign ${product.id} → ${next}`)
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
