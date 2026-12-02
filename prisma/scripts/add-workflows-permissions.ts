import { PrismaClient, BusinessUnit, PermissionAction, PermissionModule } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Ajout des permissions pour le module WORKFLOWS...")
  console.log("⚠️  Note: Utilisation du module DOSSIERS temporairement jusqu'à la migration de la base de données\n")

  const businessUnits = [BusinessUnit.TRADING, BusinessUnit.AMEN]
  const actions = [
    { action: PermissionAction.CREATE, label: "Créer des workflows" },
    { action: PermissionAction.READ, label: "Lire les workflows" },
    { action: PermissionAction.UPDATE, label: "Modifier les workflows" },
    { action: PermissionAction.DELETE, label: "Supprimer les workflows" },
  ]

  for (const bu of businessUnits) {
    const buKey = bu.toLowerCase()
    console.log(`\n📦 Business Unit: ${bu}`)

    for (const { action, label } of actions) {
      const key = `${buKey}:workflows:${action.toLowerCase()}`

      try {
        // Vérifier si la permission existe déjà
        const existing = await prisma.permission.findUnique({
          where: { key },
        })

        if (existing) {
          console.log(`  ✓ Permission déjà existante: ${key}`)
        } else {
          // Utiliser DOSSIERS comme module temporaire (sera mis à jour après migration)
          const permission = await prisma.permission.create({
            data: {
              key,
              label: `${label} (${bu})`,
              businessUnit: bu,
              module: PermissionModule.DOSSIERS, // Module temporaire
              action,
            },
          })
          console.log(`  ✅ Créée: ${key} - ${permission.label}`)
          console.log(`     (Module temporaire: DOSSIERS - sera mis à jour après migration)`)
        }
      } catch (error: any) {
        console.error(`  ❌ Erreur pour ${key}:`, error.message)
      }
    }
  }

  console.log("\n✨ Terminé!")
  console.log("\n💡 Prochaines étapes:")
  console.log("   1. Faites une migration Prisma pour ajouter WORKFLOWS à l'enum:")
  console.log("      npx prisma migrate dev --name add_workflows_module")
  console.log("   2. Régénérez le client Prisma: npx prisma generate")
  console.log("   3. Mettez à jour les permissions via /admin/amen/permissions pour changer le module de DOSSIERS à WORKFLOWS")
  console.log("   4. Assignez les permissions à votre rôle via /admin/amen/roles")
}

main()
  .catch((e) => {
    console.error("❌ Erreur:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
