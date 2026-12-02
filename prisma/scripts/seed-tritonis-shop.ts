import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

type DemoSpec = { label: string; value: string }

type DemoProduct = {
  name: Record<string, string>
  description: Record<string, string>
  price: number
  origin: string
  imageUrl: string | null
  specs: DemoSpec[]
}

function specs(rows: Record<string, string>): DemoSpec[] {
  return Object.entries(rows).map(([label, value]) => ({ label, value }))
}

type DemoCategory = {
  slug: string
  name: Record<string, string>
  description: Record<string, string>
  products: DemoProduct[]
}

const DEMO: DemoCategory[] = [
  {
    slug: "electronics",
    name: { fr: "Électronique", en: "Electronics", ar: "إلكترونيات" },
    description: {
      fr: "Audio, mobile, accessoires tech sourcés à l’international.",
      en: "Audio, mobile, international tech accessories.",
    },
    products: [
      {
        name: { fr: "Écouteurs sans fil premium", en: "Premium wireless earbuds" },
        description: { fr: "Audio haute qualité, réduction de bruit active, autonomie 32 h." },
        price: 89,
        origin: "Chine",
        imageUrl: null,
        specs: specs({
          Marque: "SoundPeak",
          Type: "Écouteurs",
          Connexion: "Bluetooth",
          Autonomie: "32 h",
          "Réduction de bruit": "Oui",
        }),
      },
      {
        name: { fr: "Montre connectée sport", en: "Sport smartwatch" },
        description: { fr: "GPS, suivi santé, étanchéité 5 ATM, écran AMOLED." },
        price: 149,
        origin: "Corée",
        imageUrl: null,
        specs: specs({
          Marque: "FitPulse",
          Type: "Montre",
          Connexion: "Bluetooth",
          Autonomie: "48 h",
          GPS: "Oui",
        }),
      },
      {
        name: { fr: "Batterie externe 20 000 mAh", en: "20 000 mAh power bank" },
        description: { fr: "Charge rapide USB-C, double port, compact voyage." },
        price: 45,
        origin: "Chine",
        imageUrl: null,
        specs: specs({
          Marque: "VoltGo",
          Type: "Batterie",
          Capacité: "20 000 mAh",
          Ports: "USB-C",
          Connexion: "Filaire",
        }),
      },
      {
        name: { fr: "Enceinte Bluetooth portable", en: "Portable Bluetooth speaker" },
        description: { fr: "Son stéréo 360°, IPX7, autonomie 18 h." },
        price: 79,
        origin: "USA",
        imageUrl: null,
        specs: specs({
          Marque: "BoomBox",
          Type: "Enceinte",
          Connexion: "Bluetooth",
          Autonomie: "18 h",
          Étanchéité: "IPX7",
        }),
      },
      {
        name: { fr: "Tablette 10 pouces", en: "10-inch tablet" },
        description: { fr: "Écran Full HD, 128 Go, idéal bureautique et streaming." },
        price: 299,
        origin: "Chine",
        imageUrl: null,
        specs: specs({
          Marque: "TabNova",
          Type: "Tablette",
          Stockage: "128 Go",
          RAM: "8 Go",
          Écran: "10\"",
        }),
      },
    ],
  },
  {
    slug: "informatique",
    name: { fr: "Informatique", en: "Computers", ar: "الحواسيب" },
    description: {
      fr: "PC portables et mini PC — RAM, stockage et processeur au choix.",
      en: "Laptops and mini PCs — RAM, storage and processor options.",
    },
    products: [
      {
        name: { fr: "PC portable 15 pouces", en: "15-inch laptop" },
        description: { fr: "Intel Core i7, 16 Go RAM, SSD 512 Go, écran Full HD." },
        price: 899,
        origin: "Chine",
        imageUrl: null,
        specs: specs({
          Marque: "NovaBook",
          Type: "PC portable",
          Processeur: "Intel Core i7",
          RAM: "16 Go",
          Stockage: "512 Go SSD",
          Écran: "15,6\"",
        }),
      },
      {
        name: { fr: "Mini PC de bureau", en: "Desktop mini PC" },
        description: { fr: "AMD Ryzen 5, 8 Go RAM, SSD 256 Go — compact et silencieux." },
        price: 549,
        origin: "Chine",
        imageUrl: null,
        specs: specs({
          Marque: "VoltGo",
          Type: "Mini PC",
          Processeur: "AMD Ryzen 5",
          RAM: "8 Go",
          Stockage: "256 Go SSD",
        }),
      },
      {
        name: { fr: "PC portable 14 pouces", en: "14-inch laptop" },
        description: { fr: "Intel Core i5, 32 Go RAM, SSD 1 To, ultrabook voyage." },
        price: 1199,
        origin: "Corée",
        imageUrl: null,
        specs: specs({
          Marque: "TabNova",
          Type: "PC portable",
          Processeur: "Intel Core i5",
          RAM: "32 Go",
          Stockage: "1 To SSD",
          Écran: "14\"",
        }),
      },
    ],
  },
  {
    slug: "home",
    name: { fr: "Maison & déco", en: "Home & decor", ar: "المنزل والديكور" },
    description: {
      fr: "Éclairage, cuisine, confort — sélection import direct.",
      en: "Lighting, kitchen, comfort — direct import selection.",
    },
    products: [
      {
        name: { fr: "Lampe design minimaliste", en: "Minimalist design lamp" },
        description: { fr: "LED dimmable, finition métal brossé, câble textile." },
        price: 65,
        origin: "Europe",
        imageUrl: null,
        specs: specs({
          Type: "Luminaire",
          Matière: "Métal",
          Ampoule: "LED",
          Style: "Minimaliste",
        }),
      },
      {
        name: { fr: "Machine à café espresso", en: "Espresso coffee machine" },
        description: { fr: "Pression 15 bars, mousseur lait intégré, compact." },
        price: 189,
        origin: "Europe",
        imageUrl: null,
        specs: specs({
          Type: "Électroménager",
          Fonction: "Expresso",
          Pression: "15 bars",
          Matière: "Acier",
        }),
      },
      {
        name: { fr: "Robot aspirateur intelligent", en: "Smart robot vacuum" },
        description: { fr: "Navigation laser, application mobile, 120 min autonomie." },
        price: 249,
        origin: "Chine",
        imageUrl: null,
        specs: specs({
          Type: "Entretien",
          Navigation: "Laser",
          Autonomie: "120 min",
          Connectivité: "Wi-Fi",
        }),
      },
      {
        name: { fr: "Fauteuil lounge scandinave", en: "Scandinavian lounge chair" },
        description: { fr: "Assise confortable, structure bois, tissu premium." },
        price: 320,
        origin: "Europe",
        imageUrl: null,
        specs: specs({
          Type: "Mobilier",
          Matière: "Bois",
          Style: "Scandinave",
          Tissu: "Premium",
        }),
      },
    ],
  },
  {
    slug: "lifestyle",
    name: { fr: "Lifestyle", en: "Lifestyle", ar: "أسلوب الحياة" },
    description: {
      fr: "Voyage, mode et outdoor — qualité retail mondiale.",
      en: "Travel, fashion and outdoor — global retail quality.",
    },
    products: [
      {
        name: { fr: "Sac voyage résistant", en: "Rugged travel bag" },
        description: { fr: "45 L, coutures renforcées, compartiment laptop 15\"." },
        price: 120,
        origin: "Canada",
        imageUrl: null,
        specs: specs({
          Marque: "TrailPack",
          Type: "Sac",
          Volume: "45 L",
          Usage: "Voyage",
        }),
      },
      {
        name: { fr: "Baskets running performance", en: "Performance running shoes" },
        description: { fr: "Amorti réactif, mesh respirant, semelle antidérapante." },
        price: 110,
        origin: "USA",
        imageUrl: null,
        specs: specs({
          Marque: "RunLite",
          Type: "Chaussures",
          Usage: "Running",
          Pointure: "36-45",
        }),
      },
      {
        name: { fr: "Lunettes de soleil polarisées", en: "Polarized sunglasses" },
        description: { fr: "Protection UV400, monture légère, étui rigide inclus." },
        price: 55,
        origin: "Italie",
        imageUrl: null,
        specs: specs({
          Marque: "Solara",
          Type: "Accessoire",
          Protection: "UV400",
          Usage: "Soleil",
        }),
      },
      {
        name: { fr: "Sac à dos urbain 25 L", en: "Urban 25 L backpack" },
        description: { fr: "Anti-vol, port USB, dos ventilé — quotidien & voyage." },
        price: 75,
        origin: "Corée",
        imageUrl: null,
        specs: specs({
          Marque: "UrbanDay",
          Type: "Sac",
          Volume: "25 L",
          Usage: "Quotidien",
        }),
      },
    ],
  },
]

async function main() {
  for (const [catIndex, cat] of DEMO.entries()) {
    await prisma.tritonisShopCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        isActive: true,
        sortOrder: catIndex,
        parentSlug: null,
      },
      create: {
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: catIndex,
        isActive: true,
        parentSlug: null,
      },
    })

    for (const [index, product] of cat.products.entries()) {
      const id = `ts-${cat.slug}-${index + 1}`
      const imageCount = await prisma.tritonisShopProductImage.count({ where: { productId: id } })
      const existing = await prisma.tritonisShopProduct.findUnique({
        where: { id },
        select: { imageUrl: true },
      })
      const imageUrl =
        imageCount > 0 && existing?.imageUrl?.includes("blob.vercel-storage.com")
          ? existing.imageUrl
          : imageCount > 0
            ? existing?.imageUrl ?? null
            : null

      await prisma.tritonisShopProduct.upsert({
        where: { id },
        update: {
          name: product.name,
          description: product.description,
          price: product.price,
          origin: product.origin,
          imageUrl,
          specs: product.specs,
          isActive: true,
          sortOrder: index,
        },
        create: {
          id,
          categorySlug: cat.slug,
          name: product.name,
          description: product.description,
          price: product.price,
          currency: "CAD",
          origin: product.origin,
          imageUrl: null,
          specs: product.specs,
          sortOrder: index,
          isActive: true,
        },
      })
      console.log(`  ✓ ${id}`)
    }
  }

  const SUBCATEGORIES = [
    { slug: "ecouteurs", parentSlug: "electronics", name: { fr: "Écouteurs", en: "Earbuds" } },
    { slug: "montres", parentSlug: "electronics", name: { fr: "Montres", en: "Watches" } },
    { slug: "batteries", parentSlug: "electronics", name: { fr: "Batteries", en: "Power banks" } },
    { slug: "enceintes", parentSlug: "electronics", name: { fr: "Enceintes", en: "Speakers" } },
    { slug: "tablettes", parentSlug: "electronics", name: { fr: "Tablettes", en: "Tablets" } },
    { slug: "pc-portables", parentSlug: "informatique", name: { fr: "PC portables", en: "Laptops" } },
    { slug: "mini-pc", parentSlug: "informatique", name: { fr: "Mini PC", en: "Mini PCs" } },
    { slug: "luminaires", parentSlug: "home", name: { fr: "Luminaires", en: "Lighting" } },
    { slug: "electromenager", parentSlug: "home", name: { fr: "Électroménager", en: "Appliances" } },
    { slug: "entretien", parentSlug: "home", name: { fr: "Entretien", en: "Cleaning" } },
    { slug: "mobilier", parentSlug: "home", name: { fr: "Mobilier", en: "Furniture" } },
    { slug: "sacs", parentSlug: "lifestyle", name: { fr: "Sacs", en: "Bags" } },
    { slug: "chaussures", parentSlug: "lifestyle", name: { fr: "Chaussures", en: "Shoes" } },
    { slug: "accessoires", parentSlug: "lifestyle", name: { fr: "Accessoires", en: "Accessories" } },
  ] as const

  const TYPE_TO_SUB: Record<string, string> = {
    Écouteurs: "ecouteurs",
    Montre: "montres",
    Batterie: "batteries",
    Enceinte: "enceintes",
    Tablette: "tablettes",
    "PC portable": "pc-portables",
    "Mini PC": "mini-pc",
    Luminaire: "luminaires",
    Électroménager: "electromenager",
    Entretien: "entretien",
    Mobilier: "mobilier",
    Sac: "sacs",
    Chaussures: "chaussures",
    Accessoire: "accessoires",
  }

  for (const [index, sub] of SUBCATEGORIES.entries()) {
    await prisma.tritonisShopCategory.upsert({
      where: { slug: sub.slug },
      update: {
        name: sub.name,
        isActive: true,
        sortOrder: 20 + index,
        parentSlug: sub.parentSlug,
      },
      create: {
        slug: sub.slug,
        name: sub.name,
        sortOrder: 20 + index,
        isActive: true,
        parentSlug: sub.parentSlug,
      },
    })
    console.log(`  · ${sub.slug} → ${sub.parentSlug}`)
  }

  for (const cat of DEMO) {
    for (const [index, product] of cat.products.entries()) {
      const typeValue = product.specs.find((spec) => spec.label === "Type")?.value
      const subSlug = typeValue ? TYPE_TO_SUB[typeValue] : undefined
      if (!subSlug) continue
      const id = `ts-${cat.slug}-${index + 1}`
      await prisma.tritonisShopProduct.update({
        where: { id },
        data: { categorySlug: subSlug },
      })
    }
  }

  const count = await prisma.tritonisShopProduct.count({ where: { isActive: true } })
  console.log(`Seed Tritonis Shop terminé — ${count} produits actifs.`)
  console.log("Exécutez: npm run db:seed:tritonis-shop-blob pour uploader les images sur Blob.")
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
