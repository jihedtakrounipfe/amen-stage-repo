import assert from "node:assert/strict"
import test from "node:test"
import { executeTritonisMotorsImport, type MotorsTx } from "./execute"
import { validateTritonisMotorsExport } from "./validate"

const text = (value: string) => ({ fr: value, en: value })

function motorsExport() {
  return {
    vehicles: [
      {
        id: "veh-neuf",
        businessUnit: "TRADING",
        channel: "PUBLIC",
        brand: "BYD",
        model: "Seal",
        year: 2026,
        version: "Design",
        versionId: null,
        price: 25000,
        currency: "USD",
        showPrices: true,
        mileage: 0,
        fuelType: "Électrique",
        transmission: "Automatique",
        color: "Noir",
        condition: "neuf",
        status: "AVAILABLE",
        description: text("Berline"),
        images: ["https://example.public.blob.vercel-storage.com/car.webp"],
        technicalInfo: { general: { brand: "BYD" } },
        countryOfOrigin: null,
        hsCode: null,
        weight: null,
      },
      {
        id: "veh-used",
        businessUnit: "TRADING",
        channel: "PUBLIC",
        brand: "Toyota",
        model: "Corolla",
        year: 2020,
        version: null,
        versionId: null,
        price: 12000,
        currency: "USD",
        showPrices: true,
        mileage: 40000,
        fuelType: "Essence",
        transmission: "Manuelle",
        color: null,
        condition: "occasion",
        status: "SOLD",
        description: null,
        images: [],
        technicalInfo: null,
        countryOfOrigin: null,
        hsCode: null,
        weight: null,
      },
    ],
    articles: [
      {
        id: "art-1",
        businessUnit: "TRADING",
        title: text("Guide"),
        slug: "guide-achat",
        excerpt: text("Résumé"),
        content: text("Contenu public"),
        image: "/trading/articles/guide.jpg",
        category: "CONSEILS_ACHAT",
        status: "PUBLISHED",
        author: "Rédaction",
        publishedAt: "2026-01-15T00:00:00.000Z",
      },
    ],
    testimonials: [
      {
        id: "quote-1",
        businessUnit: "TRADING",
        author: text("Amina"),
        role: text("Cliente"),
        text: text("Très bon suivi."),
        rating: 5,
        initials: "AM",
        sortOrder: 0,
        isActive: true,
      },
    ],
  }
}

function memoryMotors(seed: { id: string; businessUnit: string }[] = []) {
  const amen = { products: 24, writes: 0 }
  const rows = {
    vehicles: seed.map((row) => ({ ...row })),
    articles: [] as Array<Record<string, unknown>>,
    testimonials: [] as Array<Record<string, unknown>>,
  }
  const tx = {
    vehicle: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.vehicles.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: { id: string; businessUnit: string } }) => {
        rows.vehicles.push(data)
        return data
      },
    },
    article: {
      findUnique: async ({ where }: { where: { id?: string; slug?: string } }) =>
        rows.articles.find((row) => row.id === where.id || row.slug === where.slug) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.articles.push(data)
        return data
      },
    },
    testimonial: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.testimonials.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.testimonials.push(data)
        return data
      },
    },
  }
  const guarded = new Proxy(tx, {
    get(target, prop) {
      if (String(prop).toLowerCase().includes("amen")) {
        amen.writes += 1
        throw new Error("Écriture Amen interdite.")
      }
      return target[prop as keyof typeof target]
    },
  })
  return {
    amen,
    rows,
    db: { $transaction: async <T>(fn: (tx: MotorsTx) => Promise<T>) => fn(guarded as unknown as MotorsTx) },
  }
}

test("export motors valide avec neuf et occasion", () => {
  const result = validateTritonisMotorsExport(motorsExport())
  assert.equal(result.ok, true)
  assert.equal(result.counts.neuf, 1)
  assert.equal(result.counts.occasion, 1)
})

test("statut caché, VIN et brouillon refusés sans recopier le secret", () => {
  const hidden = motorsExport()
  hidden.vehicles[0].status = "HIDDEN"
  assert.equal(validateTritonisMotorsExport(hidden).errors.some((error) => error.code === "enum"), true)
  const secret = motorsExport() as { vehicles: Array<Record<string, unknown>> }
  secret.vehicles[0].vin = "SECRET-VIN-VALUE"
  const rejected = validateTritonisMotorsExport(secret)
  assert.equal(rejected.ok, false)
  assert.equal(JSON.stringify(rejected.errors).includes("SECRET-VIN-VALUE"), false)
  const draft = motorsExport()
  draft.articles[0].status = "DRAFT"
  assert.equal(validateTritonisMotorsExport(draft).errors.some((error) => error.code === "publication"), true)
})

test("doublon et témoignage inactif refusés", () => {
  const duplicate = motorsExport()
  duplicate.articles.push({ ...duplicate.articles[0] })
  assert.equal(validateTritonisMotorsExport(duplicate).errors.some((error) => error.code === "duplicate"), true)
  const inactive = motorsExport()
  inactive.testimonials[0].isActive = false
  assert.equal(validateTritonisMotorsExport(inactive).ok, false)
})

test("import idempotent, conflit Amen bloqué, catalogue Amen inchangé", async () => {
  const store = memoryMotors()
  const first = await executeTritonisMotorsImport(store.db, motorsExport())
  const second = await executeTritonisMotorsImport(store.db, motorsExport())
  assert.equal(first.created.vehicles, 2)
  assert.equal(second.skipped.vehicles, 2)
  assert.equal(store.amen.products, 24)
  assert.equal(store.amen.writes, 0)

  const conflict = memoryMotors([{ id: "veh-neuf", businessUnit: "AMEN" }])
  await assert.rejects(() => executeTritonisMotorsImport(conflict.db, motorsExport()))
  assert.equal(conflict.rows.vehicles.length, 1)
  assert.equal(conflict.amen.products, 24)
})
