import { PrismaClient, BusinessUnit, PermissionModule, PermissionAction } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🔐 Adding new permissions for Trading modules...')

  const newModules: PermissionModule[] = [
    PermissionModule.FACTURATION,
    PermissionModule.DEVIS,
    PermissionModule.VENTES,
    PermissionModule.PARTENAIRES,
    PermissionModule.COMMANDES,
    PermissionModule.EXPEDITIONS,
  ]

  const actions: PermissionAction[] = [
    PermissionAction.CREATE,
    PermissionAction.READ,
    PermissionAction.UPDATE,
    PermissionAction.DELETE,
  ]

  const makeKey = (bu: BusinessUnit, module: PermissionModule, action: PermissionAction) =>
    `${bu.toLowerCase()}:${module.toLowerCase()}:${action.toLowerCase()}`

  const permissionsData = []
  for (const bu of [BusinessUnit.TRADING, BusinessUnit.AMEN]) {
    for (const module of newModules) {
      for (const action of actions) {
        permissionsData.push({
          key: makeKey(bu, module, action),
          label: `${bu} ${module} ${action}`,
          businessUnit: bu,
          module,
          action,
        })
      }
    }
  }

  await prisma.permission.createMany({
    data: permissionsData,
    skipDuplicates: true,
  })

  console.log(`✅ Created ${permissionsData.length} new permissions`)

  // Attach new permissions to super_admin role
  const superAdminRole = await prisma.role.findFirst({
    where: { key: 'super_admin' },
  })

  if (superAdminRole) {
    const newPermissions = await prisma.permission.findMany({
      where: {
        module: { in: newModules },
      },
    })

    await prisma.rolePermission.createMany({
      data: newPermissions.map((p) => ({
        roleId: superAdminRole.id,
        permissionId: p.id,
      })),
      skipDuplicates: true,
    })

    console.log(`✅ Attached ${newPermissions.length} permissions to super_admin role`)
  }

  // Attach new permissions to staff role (only for Trading)
  const staffRole = await prisma.role.findFirst({
    where: { key: 'staff' },
  })

  if (staffRole) {
    const staffPermissions = await prisma.permission.findMany({
      where: {
        module: { in: newModules },
        businessUnit: BusinessUnit.TRADING,
        action: {
          in: [PermissionAction.CREATE, PermissionAction.READ, PermissionAction.UPDATE],
        },
      },
    })

    await prisma.rolePermission.createMany({
      data: staffPermissions.map((p) => ({
        roleId: staffRole.id,
        permissionId: p.id,
      })),
      skipDuplicates: true,
    })

    console.log(`✅ Attached ${staffPermissions.length} permissions to staff role`)
  }

  console.log('✨ Done!')
}

main()
  .catch((e) => {
    console.error('❌ Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })


