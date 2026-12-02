import { PrismaClient, BusinessUnit, PermissionModule, PermissionAction } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Ajout des permissions pour le module EXPENSES...")

  const businessUnits = [BusinessUnit.TRADING, BusinessUnit.AMEN]
  const actions = [
    { action: PermissionAction.CREATE, label: "Créer des dépenses" },
    { action: PermissionAction.READ, label: "Lire les dépenses" },
    { action: PermissionAction.UPDATE, label: "Modifier les dépenses" },
    { action: PermissionAction.DELETE, label: "Supprimer les dépenses" },
  ]

  for (const bu of businessUnits) {
    const buKey = bu.toLowerCase()
    console.log(`\n📦 Business Unit: ${bu}`)

    for (const { action, label } of actions) {
      const moduleKey = PermissionModule.EXPENSES.toLowerCase()
      const actionKey = action.toLowerCase()
      const key = `${buKey}:${moduleKey}:${actionKey}`

      try {
        // Vérifier si la permission existe déjà
        const existing = await prisma.permission.findUnique({
          where: { key },
        })

        if (existing) {
          console.log(`  ✓ Permission déjà existante: ${key}`)
        } else {
          const permission = await prisma.permission.create({
            data: {
              key,
              label: `${label} (${bu})`,
              businessUnit: bu,
              module: PermissionModule.EXPENSES,
              action,
            },
          })
          console.log(`  ✅ Créée: ${key} - ${permission.label}`)
        }
      } catch (error: any) {
        console.error(`  ❌ Erreur pour ${key}:`, error.message)
      }
    }
  }

  console.log("\n✨ Terminé!")
}

main()
  .catch((e) => {
    console.error("❌ Erreur:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
