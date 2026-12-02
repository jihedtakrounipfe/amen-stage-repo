import {
  PrismaClient,
  BusinessUnit,
  SaleType,
  Incoterm,
  UserRole,
  QuoteStatus,
} from "@prisma/client"
import * as bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Démarrage du seed des devis...")

  // Vérifier ou créer des clients
  console.log("📦 Vérification/création des clients...")
  const client1 = await prisma.user.upsert({
    where: { email: "client1@example.com" },
    update: {},
    create: {
      email: "client1@example.com",
      name: "Auto Import Tunisie",
      password: await bcrypt.hash("password123", 10),
      role: UserRole.CLIENT,
      clientData: {
        companyName: "Auto Import Tunisie",
        address: "Zone Industrielle, Route de Tunis",
        city: "Tunis",
        postalCode: "1000",
        country: "Tunisie",
        registrationNumber: "TUN-REG-2020-001",
        vatNumber: "TVA-TUN-001",
        phone: "+216 71 123 456",
        email: "client1@example.com",
        bankingInfo: {
          bankName: "Banque de Tunisie",
          iban: "TN5900100100100000123456",
          swift: "BKTNTNTT",
          currency: "TND",
        },
      },
    },
  })

  const client2 = await prisma.user.upsert({
    where: { email: "client2@example.com" },
    update: {},
    create: {
      email: "client2@example.com",
      name: "Car Export Maroc",
      password: await bcrypt.hash("password123", 10),
      role: UserRole.CLIENT,
      clientData: {
        companyName: "Car Export Maroc",
        address: "Port de Casablanca, Zone 1",
        city: "Casablanca",
        postalCode: "20000",
        country: "Maroc",
        registrationNumber: "MAR-REG-2020-001",
        vatNumber: "TVA-MAR-001",
        phone: "+212 522 123 456",
        email: "client2@example.com",
        bankingInfo: {
          bankName: "Attijariwafa Bank",
          iban: "MA6401151900000030500000000",
          swift: "BMCEMAMC",
          currency: "MAD",
        },
      },
    },
  })

  const client3 = await prisma.user.upsert({
    where: { email: "client3@example.com" },
    update: {},
    create: {
      email: "client3@example.com",
      name: "Vehicle Trading France",
      password: await bcrypt.hash("password123", 10),
      role: UserRole.CLIENT,
      clientData: {
        companyName: "Vehicle Trading France",
        address: "Port du Havre, Terminal 1",
        city: "Le Havre",
        postalCode: "76600",
        country: "France",
        registrationNumber: "FR-REG-2020-001",
        eori: "FR123456789012",
        vatNumber: "FR12345678901",
        phone: "+33 2 35 12 34 56",
        email: "client3@example.com",
        bankingInfo: {
          bankName: "BNP Paribas",
          iban: "FR1420041010050500013M02606",
          swift: "BNPAFRPP",
          currency: "EUR",
        },
      },
    },
  })

  // Vérifier ou créer des véhicules
  console.log("🚗 Vérification/création des véhicules...")
  const vehicle1 = await prisma.vehicle.upsert({
    where: { id: "seed-vehicle-1" },
    update: {},
    create: {
      id: "seed-vehicle-1",
      businessUnit: BusinessUnit.TRADING,
      brand: "Toyota",
      model: "Camry",
      year: 2022,
      price: 25000,
      currency: "USD",
      condition: "neuf",
      vin: "1HGBH41JXMN109186",
      chassisNumber: "CH123456789",
      registrationNumber: "DXB-2022-001",
      countryOfOrigin: "Japon",
      hsCode: "8703",
      weight: 1550,
      mileage: 0,
    },
  })

  const vehicle2 = await prisma.vehicle.upsert({
    where: { id: "seed-vehicle-2" },
    update: {},
    create: {
      id: "seed-vehicle-2",
      businessUnit: BusinessUnit.TRADING,
      brand: "Mercedes-Benz",
      model: "C-Class",
      year: 2021,
      price: 45000,
      currency: "USD",
      condition: "occasion",
      vin: "WDDNG8GB5KA123456",
      chassisNumber: "CH987654321",
      registrationNumber: "DXB-2021-045",
      countryOfOrigin: "Allemagne",
      hsCode: "8703",
      weight: 1650,
      mileage: 15000,
    },
  })

  const vehicle3 = await prisma.vehicle.upsert({
    where: { id: "seed-vehicle-3" },
    update: {},
    create: {
      id: "seed-vehicle-3",
      businessUnit: BusinessUnit.TRADING,
      brand: "BMW",
      model: "X5",
      year: 2023,
      price: 65000,
      currency: "USD",
      condition: "neuf",
      vin: "5UXKR0C50L9A12345",
      chassisNumber: "CH456789123",
      registrationNumber: "DXB-2023-078",
      countryOfOrigin: "Allemagne",
      hsCode: "8703",
      weight: 2100,
      mileage: 0,
    },
  })

  // Créer des devis avec toutes les informations d'export
  console.log("📄 Création des devis...")

  // Devis 1 : Export vers Tunisie avec FCL
  const quote1 = await prisma.quote.upsert({
    where: { number: "DEV-2024-001" },
    update: {},
    create: {
      businessUnit: BusinessUnit.TRADING,
      number: "DEV-2024-001",
      clientId: client1.id,
      amount: 25000,
      currency: "USD",
      issueDate: new Date("2024-01-10"),
      validUntil: new Date("2024-02-10"),
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 25000,
      status: QuoteStatus.SENT,
      saleType: SaleType.TRIANGULAIRE,
      notes: "Devis pour véhicule neuf - Export vers Tunisie",
      // Stocker toutes les données d'export dans items avec structure enrichie
      items: {
        items: [
          {
            description: "Toyota Camry 2022 - Neuf",
            quantity: 1,
            unitPrice: 25000,
            total: 25000,
            vehicleId: vehicle1.id,
            vin: vehicle1.vin,
            chassisNumber: vehicle1.chassisNumber,
            registrationNumber: vehicle1.registrationNumber,
            mileage: vehicle1.mileage,
            weight: vehicle1.weight,
            hsCode: vehicle1.hsCode,
            countryOfOrigin: vehicle1.countryOfOrigin,
            originCertificate: "CO-JP-2024-001",
            conformityCertificate: "CC-TUN-2024-001",
          },
        ],
        quoteAdditionalData: {
          incoterm: "FOB",
          loadingPort: "AEDXB",
          dischargePort: "TNTUN",
          destinationCountry: "Tunisie",
          transportMode: "Container FCL",
          // Note: blNumber, blDate, carrierName, containerNumber, expectedShipmentDate, expectedArrivalDate, insuranceValue, insuranceType sont exclus pour les devis
          quoteReferenceNumber: "REF-DEV-2024-001",
          purchaseOrderNumber: "PO-TUN-2024-001",
          exportDeclarationNumber: "EXP-DXB-2024-001",
          originCertificateNumber: "CO-JP-2024-001",
          conformityCertificateNumber: "CC-TUN-2024-001",
          exportLicenseNumber: "",
          letterOfCreditNumber: "",
          exportData: {
            companyName: "Trading Company Dubai",
            address: "Dubai Free Zone, Building 123",
            city: "Dubai",
            postalCode: "00000",
            country: "Émirats arabes unis",
            registrationNumber: "DUB-2020-001",
            eori: "",
            vatNumber: "",
            dubaiLicense: "DFZ-LIC-2020-001",
            phone: "+971 4 123 4567",
            email: "export@tradingcampany.com",
            website: "https://tradingcampany.com",
          },
          importerData: {
            companyName: "Auto Import Tunisie",
            address: "Zone Industrielle, Route de Tunis",
            city: "Tunis",
            postalCode: "1000",
            country: "Tunisie",
            registrationNumber: "TUN-REG-2020-001",
            eori: "",
            vatNumber: "TVA-TUN-001",
            phone: "+216 71 123 456",
            email: "client1@example.com",
          },
          bankingInfo: {
            bankName: "Emirates NBD",
            bankAddress: "Dubai, UAE",
            iban: "AE123456789012345678901",
            swift: "EBILAEAD",
            currency: "USD",
            accountNumber: "ACC-001-2024",
            paymentReference: "DEV-2024-001",
          },
          quoteLanguage: "en",
          paymentTerms: "Net 30 jours",
        },
      } as any,
    },
  })

  // Devis 2 : Export vers Maroc avec LCL
  const quote2 = await prisma.quote.upsert({
    where: { number: "DEV-2024-002" },
    update: {},
    create: {
      businessUnit: BusinessUnit.TRADING,
      number: "DEV-2024-002",
      clientId: client2.id,
      amount: 45000,
      currency: "USD",
      issueDate: new Date("2024-02-01"),
      validUntil: new Date("2024-03-01"),
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 45000,
      status: QuoteStatus.SENT,
      saleType: SaleType.TRIANGULAIRE,
      notes: "Devis pour véhicule d'occasion - Export vers Maroc",
      items: {
        items: [
          {
            description: "Mercedes-Benz C-Class 2021 - Occasion",
            quantity: 1,
            unitPrice: 45000,
            total: 45000,
            vehicleId: vehicle2.id,
            vin: vehicle2.vin,
            chassisNumber: vehicle2.chassisNumber,
            registrationNumber: vehicle2.registrationNumber,
            mileage: vehicle2.mileage,
            weight: vehicle2.weight,
            hsCode: vehicle2.hsCode,
            countryOfOrigin: vehicle2.countryOfOrigin,
            originCertificate: "CO-DE-2024-002",
            conformityCertificate: "CC-MAR-2024-002",
            nonGageCertificate: "CNG-2024-002",
          },
        ],
        quoteAdditionalData: {
          incoterm: "CIF",
          loadingPort: "AEDXB",
          dischargePort: "MACAS",
          destinationCountry: "Maroc",
          transportMode: "Container LCL",
          // Note: blNumber, blDate, carrierName, containerNumber, expectedShipmentDate, expectedArrivalDate, insuranceValue, insuranceType sont exclus pour les devis
          quoteReferenceNumber: "REF-DEV-2024-002",
          purchaseOrderNumber: "PO-MAR-2024-002",
          exportDeclarationNumber: "EXP-DXB-2024-002",
          originCertificateNumber: "CO-DE-2024-002",
          conformityCertificateNumber: "CC-MAR-2024-002",
          exportLicenseNumber: "EXP-LIC-2024-002",
          letterOfCreditNumber: "",
          exportData: {
            companyName: "Trading Company Dubai",
            address: "Dubai Free Zone, Building 123",
            city: "Dubai",
            postalCode: "00000",
            country: "Émirats arabes unis",
            registrationNumber: "DUB-2020-001",
            eori: "",
            vatNumber: "",
            dubaiLicense: "DFZ-LIC-2020-001",
            phone: "+971 4 123 4567",
            email: "export@tradingcampany.com",
            website: "https://tradingcampany.com",
          },
          importerData: {
            companyName: "Car Export Maroc",
            address: "Port de Casablanca, Zone 1",
            city: "Casablanca",
            postalCode: "20000",
            country: "Maroc",
            registrationNumber: "MAR-REG-2020-001",
            eori: "",
            vatNumber: "TVA-MAR-001",
            phone: "+212 522 123 456",
            email: "client2@example.com",
          },
          bankingInfo: {
            bankName: "Emirates NBD",
            bankAddress: "Dubai, UAE",
            iban: "AE123456789012345678901",
            swift: "EBILAEAD",
            currency: "USD",
            accountNumber: "ACC-002-2024",
            paymentReference: "DEV-2024-002",
          },
          quoteLanguage: "bilingual",
          paymentTerms: "50% à la commande, 50% à la livraison",
        },
      } as any,
    },
  })

  // Devis 3 : Export vers France avec RORO
  const quote3 = await prisma.quote.upsert({
    where: { number: "DEV-2024-003" },
    update: {},
    create: {
      businessUnit: BusinessUnit.TRADING,
      number: "DEV-2024-003",
      clientId: client3.id,
      amount: 65000,
      currency: "EUR",
      issueDate: new Date("2024-03-01"),
      validUntil: new Date("2024-04-01"),
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 65000,
      status: QuoteStatus.DRAFT,
      saleType: SaleType.DIRECTE,
      notes: "Devis pour véhicule neuf - Export vers France (UE)",
      items: {
        items: [
          {
            description: "BMW X5 2023 - Neuf",
            quantity: 1,
            unitPrice: 65000,
            total: 65000,
            vehicleId: vehicle3.id,
            vin: vehicle3.vin,
            chassisNumber: vehicle3.chassisNumber,
            registrationNumber: vehicle3.registrationNumber,
            mileage: vehicle3.mileage,
            weight: vehicle3.weight,
            hsCode: vehicle3.hsCode,
            countryOfOrigin: vehicle3.countryOfOrigin,
            originCertificate: "CO-DE-2024-003",
            conformityCertificate: "CC-EU-2024-003",
          },
        ],
        quoteAdditionalData: {
          incoterm: "DDP",
          loadingPort: "AEDXB",
          dischargePort: "FRLEH",
          destinationCountry: "France",
          transportMode: "RORO",
          // Note: blNumber, blDate, carrierName, containerNumber, expectedShipmentDate, expectedArrivalDate, insuranceValue, insuranceType sont exclus pour les devis
          quoteReferenceNumber: "REF-DEV-2024-003",
          purchaseOrderNumber: "PO-FR-2024-003",
          exportDeclarationNumber: "EXP-DXB-2024-003",
          originCertificateNumber: "CO-DE-2024-003",
          conformityCertificateNumber: "CC-EU-2024-003",
          exportLicenseNumber: "",
          letterOfCreditNumber: "LC-FR-2024-003",
          exportData: {
            companyName: "Trading Company Dubai",
            address: "Dubai Free Zone, Building 123",
            city: "Dubai",
            postalCode: "00000",
            country: "Émirats arabes unis",
            registrationNumber: "DUB-2020-001",
            eori: "",
            vatNumber: "",
            dubaiLicense: "DFZ-LIC-2020-001",
            phone: "+971 4 123 4567",
            email: "export@tradingcampany.com",
            website: "https://tradingcampany.com",
          },
          importerData: {
            companyName: "Vehicle Trading France",
            address: "Port du Havre, Terminal 1",
            city: "Le Havre",
            postalCode: "76600",
            country: "France",
            registrationNumber: "FR-REG-2020-001",
            eori: "FR123456789012",
            vatNumber: "FR12345678901",
            phone: "+33 2 35 12 34 56",
            email: "client3@example.com",
          },
          bankingInfo: {
            bankName: "Emirates NBD",
            bankAddress: "Dubai, UAE",
            iban: "AE123456789012345678901",
            swift: "EBILAEAD",
            currency: "EUR",
            accountNumber: "ACC-003-2024",
            paymentReference: "DEV-2024-003",
          },
          quoteLanguage: "fr",
          paymentTerms: "Lettre de crédit",
        },
      } as any,
    },
  })

  console.log("✅ Seed des devis terminé avec succès!")
  console.log(`   - 3 clients vérifiés/créés`)
  console.log(`   - 3 véhicules vérifiés/créés`)
  console.log(`   - 3 devis créés`)
  console.log("\n📋 Devis créés:")
  console.log(`   - ${quote1.number} - ${quote1.totalAmount} ${quote1.currency} (${quote1.status})`)
  console.log(`   - ${quote2.number} - ${quote2.totalAmount} ${quote2.currency} (${quote2.status})`)
  console.log(`   - ${quote3.number} - ${quote3.totalAmount} ${quote3.currency} (${quote3.status})`)
}

main()
  .catch((e) => {
    console.error("❌ Erreur lors du seed des devis:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
