import { PrismaClient, BusinessUnit } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Création du rôle superadmin AMEN pour admin@tradingcampany.com...")

  // Trouver l'utilisateur admin
  const adminEmail = "admin@tradingcampany.com"
  const user = await prisma.user.findUnique({
    where: { email: adminEmail },
  })

  if (!user) {
    console.error(`❌ Utilisateur ${adminEmail} non trouvé`)
    console.log("💡 Vérifiez que l'email est correct (admin@tradingcampany.com)")
    return
  }

  console.log(`✅ Utilisateur trouvé: ${user.email}`)

  // Créer ou récupérer le rôle superadmin pour AMEN
  const roleKey = "superadmin-amen"
  let role = await prisma.role.findUnique({
    where: { key: roleKey },
  })

  if (!role) {
    role = await prisma.role.create({
      data: {
        key: roleKey,
        name: "Super Admin AMEN",
        businessUnit: BusinessUnit.AMEN,
        isSystem: false,
      },
    })
    console.log(`✅ Rôle créé: ${role.name} (${role.key})`)
  } else {
    console.log(`✓ Rôle déjà existant: ${role.name} (${role.key})`)
  }

  // Récupérer toutes les permissions AMEN
  const amenPermissions = await prisma.permission.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
  })

  console.log(`\n📋 ${amenPermissions.length} permissions AMEN trouvées`)

  // Assigner toutes les permissions au rôle superadmin
  const existingRolePermissions = await prisma.rolePermission.findMany({
    where: { roleId: role.id },
    select: { permissionId: true },
  })

  const existingPermissionIds = new Set(existingRolePermissions.map((rp) => rp.permissionId))
  const permissionsToAdd = amenPermissions.filter((p) => !existingPermissionIds.has(p.id))

  if (permissionsToAdd.length > 0) {
    await prisma.rolePermission.createMany({
      data: permissionsToAdd.map((p) => ({
        roleId: role.id,
        permissionId: p.id,
      })),
      skipDuplicates: true,
    })
    console.log(`✅ ${permissionsToAdd.length} permission(s) assignée(s) au rôle superadmin`)
  } else {
    console.log(`✓ Toutes les permissions sont déjà assignées au rôle superadmin`)
  }

  // Assigner le rôle superadmin à l'utilisateur
  const existingUserRole = await prisma.userRoleLink.findUnique({
    where: {
      userId_roleId: {
        userId: user.id,
        roleId: role.id,
      },
    },
  })

  if (!existingUserRole) {
    await prisma.userRoleLink.create({
      data: {
        userId: user.id,
        roleId: role.id,
      },
    })
    console.log(`✅ Rôle superadmin assigné à ${user.email}`)
  } else {
    console.log(`✓ Le rôle superadmin est déjà assigné à ${user.email}`)
  }

  console.log("\n✨ Terminé!")
  console.log(`\n📊 Résumé:`)
  console.log(`   - Utilisateur: ${user.email}`)
  console.log(`   - Rôle: ${role.name}`)
  console.log(`   - Permissions: ${amenPermissions.length} permissions AMEN`)
}

main()
  .catch((e) => {
    console.error("❌ Erreur:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
