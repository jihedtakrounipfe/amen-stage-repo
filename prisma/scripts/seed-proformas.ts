import {
  PrismaClient,
  BusinessUnit,
  SaleType,
  Incoterm,
  UserRole,
} from "@prisma/client"
import * as bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Démarrage du seed des proformas...")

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

  // Créer des proformas avec toutes les informations d'export
  console.log("📄 Création des proformas...")

  // Proforma 1 : Export vers Tunisie avec FCL
  const proforma1 = await prisma.proforma.upsert({
    where: { number: "PRO-2024-001" },
    update: {},
    create: {
      businessUnit: BusinessUnit.TRADING,
      number: "PRO-2024-001",
      clientId: client1.id,
      amount: 25000,
      currency: "USD",
      issueDate: new Date("2024-01-10"),
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 25000,
      saleType: SaleType.TRIANGULAIRE,
      notes: "Proforma pour véhicule neuf - Export vers Tunisie",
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
        exportData: {
          incoterm: "FOB",
          loadingPort: "AEDXB",
          dischargePort: "TNTUN",
          destinationCountry: "Tunisie",
          transportMode: "Container FCL",
          blNumber: "BL-DXB-TUN-2024-001",
          blDate: "2024-01-20",
          carrierName: "Maersk Line",
          containerNumber: "MSKU1234567",
          expectedShipmentDate: "2024-01-25",
          expectedArrivalDate: "2024-02-10",
          proformaInvoiceNumber: "",
          purchaseOrderNumber: "PO-TUN-2024-001",
          exportDeclarationNumber: "EXP-DXB-2024-001",
          originCertificateNumber: "CO-JP-2024-001",
          conformityCertificateNumber: "CC-TUN-2024-001",
          exportLicenseNumber: "",
          letterOfCreditNumber: "",
          exporterData: {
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
            paymentReference: "PRO-2024-001",
          },
          insuranceValue: 25000,
          insuranceType: "all_risks",
          proformaLanguage: "en",
          paymentTerms: "Net 30 jours",
        },
      } as any,
    },
  })

  // Proforma 2 : Export vers Maroc avec LCL
  const proforma2 = await prisma.proforma.upsert({
    where: { number: "PRO-2024-002" },
    update: {},
    create: {
      businessUnit: BusinessUnit.TRADING,
      number: "PRO-2024-002",
      clientId: client2.id,
      amount: 45000,
      currency: "USD",
      issueDate: new Date("2024-02-01"),
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 45000,
      saleType: SaleType.TRIANGULAIRE,
      notes: "Proforma pour véhicule d'occasion - Export vers Maroc",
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
        exportData: {
          incoterm: "CIF",
          loadingPort: "AEDXB",
          dischargePort: "MACAS",
          destinationCountry: "Maroc",
          transportMode: "Container LCL",
          blNumber: "BL-DXB-CAS-2024-002",
          blDate: "2024-02-05",
          carrierName: "CMA CGM",
          containerNumber: "CMAU9876543",
          expectedShipmentDate: "2024-02-10",
          expectedArrivalDate: "2024-02-25",
          proformaInvoiceNumber: "",
          purchaseOrderNumber: "PO-MAR-2024-002",
          exportDeclarationNumber: "EXP-DXB-2024-002",
          originCertificateNumber: "CO-DE-2024-002",
          conformityCertificateNumber: "CC-MAR-2024-002",
          exportLicenseNumber: "EXP-LIC-2024-002",
          letterOfCreditNumber: "",
          exporterData: {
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
            paymentReference: "PRO-2024-002",
          },
          insuranceValue: 45000,
          insuranceType: "all_risks",
          proformaLanguage: "bilingual",
          paymentTerms: "50% à la commande, 50% à la livraison",
        },
      } as any,
    },
  })

  // Proforma 3 : Export vers France avec RORO
  const proforma3 = await prisma.proforma.upsert({
    where: { number: "PRO-2024-003" },
    update: {},
    create: {
      businessUnit: BusinessUnit.TRADING,
      number: "PRO-2024-003",
      clientId: client3.id,
      amount: 65000,
      currency: "EUR",
      issueDate: new Date("2024-03-01"),
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 65000,
      saleType: SaleType.DIRECTE,
      notes: "Proforma pour véhicule neuf - Export vers France (UE)",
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
        exportData: {
          incoterm: "DDP",
          loadingPort: "AEDXB",
          dischargePort: "FRLEH",
          destinationCountry: "France",
          transportMode: "RORO",
          blNumber: "BL-DXB-LEH-2024-003",
          blDate: "2024-03-05",
          carrierName: "Grimaldi Lines",
          containerNumber: "",
          expectedShipmentDate: "2024-03-10",
          expectedArrivalDate: "2024-03-25",
          proformaInvoiceNumber: "",
          purchaseOrderNumber: "PO-FR-2024-003",
          exportDeclarationNumber: "EXP-DXB-2024-003",
          originCertificateNumber: "CO-DE-2024-003",
          conformityCertificateNumber: "CC-EU-2024-003",
          exportLicenseNumber: "",
          letterOfCreditNumber: "LC-FR-2024-003",
          exporterData: {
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
            paymentReference: "PRO-2024-003",
          },
          insuranceValue: 65000,
          insuranceType: "all_risks",
          proformaLanguage: "fr",
          paymentTerms: "Lettre de crédit",
        },
      } as any,
    },
  })

  console.log("✅ Seed des proformas terminé avec succès!")
  console.log(`   - 3 clients vérifiés/créés`)
  console.log(`   - 3 véhicules vérifiés/créés`)
  console.log(`   - 3 proformas créés`)
  console.log("\n📋 Proformas créés:")
  console.log(`   - ${proforma1.number} - ${proforma1.totalAmount} ${proforma1.currency}`)
  console.log(`   - ${proforma2.number} - ${proforma2.totalAmount} ${proforma2.currency}`)
  console.log(`   - ${proforma3.number} - ${proforma3.totalAmount} ${proforma3.currency}`)
}

main()
  .catch((e) => {
    console.error("❌ Erreur lors du seed des proformas:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
