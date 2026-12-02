import { PrismaClient, BusinessUnit, VehicleChannel } from "@prisma/client"

const prisma = new PrismaClient()

const DEMO = [
  { brand: "Peugeot", model: "208", year: 2020, price: 42800, mileage: 72000, fuelType: "essence", transmission: "Manuelle", color: "Gris", governorate: "Tunis", bodyType: "citadine" },
  { brand: "Volkswagen", model: "Golf", year: 2019, price: 61500, mileage: 98000, fuelType: "diesel", transmission: "Manuelle", color: "Blanc", governorate: "Sfax", bodyType: "berline" },
  { brand: "Kia", model: "Sportage", year: 2021, price: 89500, mileage: 54000, fuelType: "diesel", transmission: "Automatique", color: "Noir", governorate: "Ariana", bodyType: "suv" },
  { brand: "Renault", model: "Clio", year: 2018, price: 33900, mileage: 112000, fuelType: "essence", transmission: "Manuelle", color: "Rouge", governorate: "Sousse", bodyType: "citadine" },
  { brand: "Hyundai", model: "Tucson", year: 2022, price: 112000, mileage: 28000, fuelType: "hybrid", transmission: "Automatique", color: "Bleu", governorate: "Tunis", bodyType: "suv" },
  { brand: "Mercedes", model: "Classe A", year: 2019, price: 98000, mileage: 67000, fuelType: "essence", transmission: "Automatique", color: "Noir", governorate: "Ben Arous", bodyType: "berline" },
  { brand: "Toyota", model: "Corolla", year: 2020, price: 76500, mileage: 81000, fuelType: "essence", transmission: "Automatique", color: "Blanc", governorate: "Nabeul", bodyType: "berline" },
  { brand: "BMW", model: "Serie 3", year: 2017, price: 84500, mileage: 124000, fuelType: "diesel", transmission: "Automatique", color: "Gris", governorate: "Monastir", bodyType: "berline" },
]

async function main() {
  const existing = await prisma.vehicle.count({
    where: { businessUnit: BusinessUnit.AMEN, condition: "occasion" },
  })
  if (existing > 0) {
    console.log(`Amen Cars a déjà ${existing} véhicule(s). Pas de seed.`)
    return
  }

  for (const car of DEMO) {
    await prisma.vehicle.create({
      data: {
        businessUnit: BusinessUnit.AMEN,
        channel: VehicleChannel.PUBLIC,
        condition: "occasion",
        currency: "TND",
        status: "AVAILABLE",
        showPrices: true,
        brand: car.brand,
        model: car.model,
        year: car.year,
        price: car.price,
        mileage: car.mileage,
        fuelType: car.fuelType,
        transmission: car.transmission,
        color: car.color,
        countryOfOrigin: "Tunisie",
        description: {
          fr: `${car.brand} ${car.model} ${car.year}, ${car.mileage.toLocaleString("fr-TN")} km.`,
        },
        technicalInfo: { governorate: car.governorate, bodyType: car.bodyType },
        images: [],
      },
    })
  }
  console.log(`Seed Amen Cars: ${DEMO.length} annonces.`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
