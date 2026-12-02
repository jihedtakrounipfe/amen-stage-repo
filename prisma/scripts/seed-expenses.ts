import {
  PrismaClient,
  BusinessUnit,
  ExpenseCategory,
  ExpenseStatus,
  PartnerType,
} from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Démarrage du seed des dépenses...")

  // Récupérer ou créer des partenaires pour les dépenses
  console.log("📦 Vérification/création des partenaires...")
  
  const supplier1 = await prisma.businessPartner.upsert({
    where: { 
      id: "supplier-expense-1" 
    },
    update: {},
    create: {
      id: "supplier-expense-1",
      businessUnit: BusinessUnit.TRADING,
      type: PartnerType.FOURNISSEUR,
      name: "Transport Express Dubai",
      email: "contact@transportexpress.ae",
      phone: "+971 4 123 4567",
      isActive: true,
    },
  })

  const supplier2 = await prisma.businessPartner.upsert({
    where: { 
      id: "supplier-expense-2" 
    },
    update: {},
    create: {
      id: "supplier-expense-2",
      businessUnit: BusinessUnit.TRADING,
      type: PartnerType.TRANSPORTEUR,
      name: "Logistics Pro UAE",
      email: "info@logisticspro.ae",
      phone: "+971 4 987 6543",
      isActive: true,
    },
  })

  // Récupérer une vente existante (optionnel)
  const sale = await prisma.sale.findFirst({
    where: { businessUnit: BusinessUnit.TRADING },
  })

  // Créer des dépenses d'exemple
  console.log("💰 Création des dépenses d'exemple...")

  const expenses = [
    {
      number: "EXP-T-2024-0001",
      businessUnit: BusinessUnit.TRADING,
      category: ExpenseCategory.TRANSPORT,
      status: ExpenseStatus.PAID,
      amount: 1500.00,
      currency: "USD",
      expenseDate: new Date("2024-01-15"),
      paidDate: new Date("2024-01-16"),
      description: "Frais de transport pour véhicule - Port de Jebel Ali vers Tunis",
      supplierId: supplier1.id,
      saleId: sale?.id,
      notes: "Transport RORO - Conteneur 40 pieds",
    },
    {
      number: "EXP-T-2024-0002",
      businessUnit: BusinessUnit.TRADING,
      category: ExpenseCategory.SUPPLIER,
      status: ExpenseStatus.PENDING,
      amount: 850.00,
      currency: "USD",
      expenseDate: new Date("2024-01-20"),
      description: "Paiement fournisseur - Pièces détachées",
      supplierId: supplier2.id,
      notes: "En attente de validation",
    },
    {
      number: "EXP-T-2024-0003",
      businessUnit: BusinessUnit.TRADING,
      category: ExpenseCategory.ADMINISTRATIVE,
      status: ExpenseStatus.PAID,
      amount: 250.00,
      currency: "USD",
      expenseDate: new Date("2024-01-10"),
      paidDate: new Date("2024-01-10"),
      description: "Frais administratifs - Certificat d'origine",
      notes: "Certificat délivré par la chambre de commerce",
    },
    {
      number: "EXP-T-2024-0004",
      businessUnit: BusinessUnit.TRADING,
      category: ExpenseCategory.TAXES,
      status: ExpenseStatus.PAID,
      amount: 500.00,
      currency: "USD",
      expenseDate: new Date("2024-01-05"),
      paidDate: new Date("2024-01-05"),
      description: "Taxes douanières - Import Dubai",
      notes: "Taxe VAT Dubai Free Zone",
    },
    {
      number: "EXP-T-2024-0005",
      businessUnit: BusinessUnit.TRADING,
      category: ExpenseCategory.MARKETING,
      status: ExpenseStatus.PENDING,
      amount: 1200.00,
      currency: "USD",
      expenseDate: new Date("2024-01-25"),
      description: "Campagne publicitaire - Réseaux sociaux",
      notes: "Facebook Ads - Janvier 2024",
    },
  ]

  for (const expenseData of expenses) {
    try {
      const existing = await prisma.expense.findUnique({
        where: { number: expenseData.number },
      })

      if (existing) {
        console.log(`  ✓ Dépense déjà existante: ${expenseData.number}`)
      } else {
        const expense = await prisma.expense.create({
          data: expenseData,
        })
        console.log(`  ✅ Créée: ${expense.number} - ${expense.description}`)
      }
    } catch (error: any) {
      console.error(`  ❌ Erreur pour ${expenseData.number}:`, error.message)
    }
  }

  console.log("\n✨ Seed des dépenses terminé!")
}

main()
  .catch((e) => {
    console.error("❌ Erreur:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
