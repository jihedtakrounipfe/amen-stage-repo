import {
  PrismaClient,
  UserRole,
  VehicleStatus,
  ArticleCategory,
  ArticleStatus,
  Prisma,
  BusinessUnit,
  PermissionAction,
  PermissionModule,
  SaleType,
  NotificationTrigger,
  NotificationStatus,
} from '@prisma/client'
import bcrypt from 'bcryptjs'
import { createMultilingualText } from '../lib/i18n'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting seed...')

  // Clear existing data (optional - comment out if you want to keep existing data)
  console.log('🧹 Cleaning existing data...')
  await prisma.notificationLog.deleteMany()
  await prisma.notificationRecipient.deleteMany()
  await prisma.notificationRule.deleteMany()
  await prisma.userRoleLink.deleteMany()
  await prisma.rolePermission.deleteMany()
  await prisma.permission.deleteMany()
  await prisma.role.deleteMany()
  await prisma.siteSetting.deleteMany()
  await prisma.document.deleteMany()
  await prisma.dossier.deleteMany()
  await prisma.vehicle.deleteMany()
  await prisma.article.deleteMany()
  await prisma.account.deleteMany()
  await prisma.session.deleteMany()
  await prisma.user.deleteMany()

  // Create users
  console.log('👤 Creating users...')
  const hashedPassword = await bcrypt.hash('password123', 10)

  const admin = await prisma.user.create({
    data: {
      email: 'admin@tradingcampany.com',
      name: 'Admin Trading campany',
      password: hashedPassword,
      role: UserRole.ADMIN,
    },
  })

  const agent = await prisma.user.create({
    data: {
      email: 'agent@tradingcampany.com',
      name: 'Agent Commercial',
      password: hashedPassword,
      role: UserRole.AGENT,
    },
  })

  const client = await prisma.user.create({
    data: {
      email: 'client@example.com',
      name: 'Client Test',
      password: hashedPassword,
      role: UserRole.CLIENT,
    },
  })

  console.log(`✅ Created ${3} users`)

  // Create default site settings
  console.log("⚙️ Creating site settings...")
  await prisma.siteSetting.createMany({
    data: [
      {
        businessUnit: BusinessUnit.TRADING,
        data: {
          companyName: process.env.NEXT_PUBLIC_TRADING_COMPANY_NAME || "Trading",
          email: "contact@tradingcampany.com",
          phone: "",
          whatsapp: "",
          address: "",
          socials: {},
          seo: {},
        },
      },
      {
        businessUnit: BusinessUnit.AMEN,
        data: {
          companyName: "Amen Global Assistance",
          email: "contact@amenglobal.tn",
          phone: "",
          whatsapp: "",
          address: "",
          socials: {},
          seo: {},
        },
      },
    ],
    skipDuplicates: true,
  })
  console.log("✅ Site settings created")

  // Create permissions (module × action × businessUnit)
  console.log('🔐 Creating permissions...')

  const modules: PermissionModule[] = [
    PermissionModule.SETTINGS,
    PermissionModule.CMS,
    PermissionModule.USERS,
    PermissionModule.ROLES,
    PermissionModule.PERMISSIONS,
    PermissionModule.VEHICLES,
    PermissionModule.DOSSIERS,
    PermissionModule.DOCUMENTS,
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

  const permissionsData: Prisma.PermissionCreateManyInput[] = []
  for (const bu of [BusinessUnit.TRADING, BusinessUnit.AMEN]) {
    for (const module of modules) {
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

  await prisma.permission.createMany({ data: permissionsData, skipDuplicates: true })
  const allPermissions = await prisma.permission.findMany()
  console.log(`✅ Ensured ${allPermissions.length} permissions`)

  // Create roles
  console.log('🧩 Creating roles...')
  const superAdminRole = await prisma.role.create({
    data: {
      key: 'super_admin',
      name: 'Super Admin',
      isSystem: true,
    },
  })

  const staffRole = await prisma.role.create({
    data: {
      key: 'staff',
      name: 'Staff',
      isSystem: true,
    },
  })

  // Attach permissions to roles
  console.log('🔗 Attaching permissions to roles...')
  // Super Admin: all permissions
  await prisma.rolePermission.createMany({
    data: allPermissions.map((p) => ({ roleId: superAdminRole.id, permissionId: p.id })),
    skipDuplicates: true,
  })

  // Staff: read everywhere, write on vehicles/dossiers/documents/cms (Trading + Amen), no RBAC admin modules
  const staffAllowedModules = new Set<PermissionModule>([
    PermissionModule.CMS,
    PermissionModule.VEHICLES,
    PermissionModule.DOSSIERS,
    PermissionModule.DOCUMENTS,
    PermissionModule.SETTINGS,
    PermissionModule.FACTURATION,
    PermissionModule.DEVIS,
    PermissionModule.VENTES,
    PermissionModule.PARTENAIRES,
    PermissionModule.COMMANDES,
    PermissionModule.EXPEDITIONS,
  ])
  const staffAllowedActions = new Set<PermissionAction>([
    PermissionAction.CREATE,
    PermissionAction.READ,
    PermissionAction.UPDATE,
  ])

  const staffPermissions = allPermissions.filter(
    (p) => staffAllowedModules.has(p.module) && staffAllowedActions.has(p.action)
  )
  await prisma.rolePermission.createMany({
    data: staffPermissions.map((p) => ({ roleId: staffRole.id, permissionId: p.id })),
    skipDuplicates: true,
  })

  // Assign roles to users
  console.log('👥 Assigning roles to users...')
  await prisma.userRoleLink.createMany({
    data: [
      { userId: admin.id, roleId: superAdminRole.id },
      { userId: agent.id, roleId: staffRole.id },
    ],
    skipDuplicates: true,
  })
  console.log('✅ Assigned roles to admin/agent')

  // Create vehicles
  console.log('🚗 Creating vehicles...')
  
  // Helper function to convert string descriptions to multilingual
  const toMultilingual = (text: string) => createMultilingualText(text)

  const vehicles = [
    // Véhicules électriques
    {
      brand: 'Tesla',
      model: 'Model S Plaid',
      year: 2024,
      price: 95000,
      currency: 'USD',
      mileage: 0,
      condition: 'neuf',
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: 'Noir',
      status: VehicleStatus.AVAILABLE,
      description: 'Véhicule électrique de luxe avec une autonomie exceptionnelle et des performances de pointe. Parfait pour les Tunisiens non-résidents bénéficiant du régime FCR.',
      images: [
        'https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '1020 ch',
        autonomie: '628 km',
        acceleration: '0-100 km/h en 2.1s',
        vitesseMax: '322 km/h',
        couple: '1420 Nm',
        batterie: '100 kWh',
        chargeRapide: '250 kW (Supercharger)',
        nbPlaces: '5',
        nbPortes: '4',
        volumeCoffre: '709 L',
        longueur: '4970 mm',
        largeur: '1964 mm',
        hauteur: '1445 mm',
        poids: '2162 kg',
        traction: 'Intégrale',
        normeEmission: 'Euro 6',
        garantie: '4 ans / 80 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: false,
        infodivertissement: [
          'Écran tactile 17 pouces',
          'Système audio premium 22 haut-parleurs',
          'Apple CarPlay',
          'Android Auto',
          'WiFi et 4G LTE',
          'Streaming vidéo',
          'Jeux intégrés'
        ],
        navigation: [
          'GPS intégré avec cartes mises à jour',
          'Navigation vocale',
          'Trafic en temps réel',
          'Recherche de bornes de recharge'
        ],
        assistanceConduite: [
          'Autopilot complet',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Détection des piétons',
          'Park assist',
          'Summon (appel à distance)'
        ],
        connectivite: [
          'WiFi',
          'Bluetooth 5.0',
          'USB-C (avant et arrière)',
          'Charge sans fil',
          'Application mobile Tesla'
        ],
        securite: [
          '8 airbags',
          'ESP (Electronic Stability Program)',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Caméras 360°',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en cuir Nappa',
          'Sièges avant chauffants et ventilés',
          'Sièges arrière chauffants',
          'Climatisation tri-zone',
          'Toit panoramique vitré',
          'Éclairage d\'ambiance LED',
          'Système audio premium'
        ],
        interieur: [
          'Volant en cuir avec chauffage',
          'Tableau de bord numérique 17 pouces',
          'Écran arrière pour passagers',
          'Rétroviseurs électriques',
          'Mémoire des positions de sièges',
          'Rangement central',
          'Cendrier et allume-cigare'
        ],
        exterieur: [
          'Jantes alliage 21 pouces',
          'Phares LED adaptatifs',
          'Feux arrière LED',
          'Rétroviseurs électriques rabattables',
          'Toit ouvrant panoramique',
          'Pare-chocs avant/arrière',
          'Badges chromés'
        ],
        reservoir: 'N/A (Électrique)',
        pneus: '265/35 R21 (avant), 295/30 R21 (arrière)',
        freinage: 'Disques ventilés avant/arrière avec freinage régénératif',
        suspension: 'Suspension pneumatique adaptative',
        eclairage: 'LED Matrix avant et arrière',
      },
    },
    {
      brand: 'BMW',
      model: 'iX xDrive50',
      year: 2024,
      price: 85000,
      currency: 'USD',
      mileage: 5000,
      condition: 'occasion',
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: 'Blanc',
      status: VehicleStatus.AVAILABLE,
      description: 'SUV électrique premium de BMW avec technologie de pointe et design luxueux. Éligible au régime FCR.',
      images: [
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '523 ch',
        autonomie: '630 km',
        acceleration: '0-100 km/h en 4.6s',
        vitesseMax: '200 km/h (limitée)',
        couple: '765 Nm',
        batterie: '111.5 kWh',
        chargeRapide: '200 kW (DC)',
        nbPlaces: '5',
        nbPortes: '5',
        volumeCoffre: '500 L',
        longueur: '4953 mm',
        largeur: '1967 mm',
        hauteur: '1695 mm',
        poids: '2585 kg',
        traction: 'Intégrale (xDrive)',
        normeEmission: 'Euro 6',
        garantie: '3 ans / 100 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: false,
        infodivertissement: [
          'Écran courbe 14.9 pouces',
          'Système iDrive 8.5',
          'Apple CarPlay sans fil',
          'Android Auto',
          'Système audio Harman Kardon',
          'WiFi hotspot'
        ],
        navigation: [
          'Navigation BMW avec cartes 3D',
          'Navigation vocale',
          'Trafic en temps réel',
          'Recherche de bornes de recharge'
        ],
        assistanceConduite: [
          'Assistance à la conduite professionnelle',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Park assist avec caméras 360°',
          'Détection des angles morts'
        ],
        connectivite: [
          'WiFi',
          'Bluetooth 5.0',
          'USB-C',
          'Charge sans fil',
          'Application MyBMW'
        ],
        securite: [
          '6 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Caméras 360°',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en cuir Vernasca',
          'Sièges avant chauffants et ventilés',
          'Climatisation automatique bi-zone',
          'Toit panoramique',
          'Éclairage d\'ambiance',
          'Système audio premium'
        ],
        interieur: [
          'Volant en cuir avec chauffage',
          'Tableau de bord numérique',
          'Rétroviseurs électriques',
          'Mémoire des positions',
          'Rangement central'
        ],
        exterieur: [
          'Jantes alliage 21 pouces',
          'Phares LED adaptatifs',
          'Feux arrière LED',
          'Rétroviseurs électriques',
          'Grille BMW Iconic Glow'
        ],
        reservoir: 'N/A (Électrique)',
        pneus: '255/50 R21',
        freinage: 'Disques ventilés avec freinage régénératif',
        suspension: 'Suspension pneumatique adaptative',
        eclairage: 'LED Matrix avant et arrière',
      },
    },
    {
      brand: 'Mercedes-Benz',
      model: 'EQS 450+',
      year: 2024,
      price: 105000,
      currency: 'USD',
      mileage: 0,
      condition: 'neuf',
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: 'Argent',
      status: VehicleStatus.AVAILABLE,
      description: 'Berline électrique de luxe Mercedes avec intérieur ultra-moderne et confort exceptionnel.',
      images: [
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '333 ch',
        autonomie: '780 km',
        acceleration: '0-100 km/h en 6.2s',
        vitesseMax: '210 km/h',
        couple: '568 Nm',
        batterie: '107.8 kWh',
        chargeRapide: '200 kW (DC)',
        nbPlaces: '5',
        nbPortes: '4',
        volumeCoffre: '610 L',
        longueur: '5216 mm',
        largeur: '1926 mm',
        hauteur: '1512 mm',
        poids: '2580 kg',
        traction: 'Propulsion arrière',
        normeEmission: 'Euro 6',
        garantie: '4 ans / 100 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: false,
        infodivertissement: [
          'Écran MBUX Hyperscreen 56 pouces',
          'Système audio Burmester 4D',
          'Apple CarPlay',
          'Android Auto',
          'WiFi et 4G LTE',
          'Streaming vidéo'
        ],
        navigation: [
          'Navigation MBUX avec réalité augmentée',
          'Navigation vocale "Hey Mercedes"',
          'Trafic en temps réel',
          'Recherche de bornes de recharge'
        ],
        assistanceConduite: [
          'Drive Pilot (conduite autonome niveau 3)',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Park assist avec caméras 360°',
          'Détection des angles morts'
        ],
        connectivite: [
          'WiFi',
          'Bluetooth 5.0',
          'USB-C',
          'Charge sans fil',
          'Application Mercedes me'
        ],
        securite: [
          '9 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Caméras 360°',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en cuir Nappa',
          'Sièges avant chauffants, ventilés et massants',
          'Sièges arrière chauffants',
          'Climatisation automatique quadri-zone',
          'Toit panoramique',
          'Éclairage d\'ambiance 64 couleurs',
          'Système audio premium'
        ],
        interieur: [
          'Volant en cuir avec chauffage',
          'Tableau de bord MBUX Hyperscreen',
          'Écran arrière pour passagers',
          'Rétroviseurs électriques',
          'Mémoire des positions',
          'Rangement central premium'
        ],
        exterieur: [
          'Jantes alliage 20 pouces',
          'Phares Digital Light',
          'Feux arrière LED',
          'Rétroviseurs électriques',
          'Grille chromée',
          'Badges AMG'
        ],
        reservoir: 'N/A (Électrique)',
        pneus: '255/45 R20',
        freinage: 'Disques ventilés avec freinage régénératif',
        suspension: 'Suspension pneumatique Airmatic',
        eclairage: 'LED Digital Light avant et arrière',
      },
    },
    // Véhicules hybrides
    {
      brand: 'Toyota',
      model: 'Prius Prime',
      year: 2024,
      price: 35000,
      currency: 'USD',
      mileage: 0,
      condition: 'neuf',
      fuelType: 'Hybride Rechargeable',
      transmission: 'Automatique CVT',
      color: 'Bleu',
      status: VehicleStatus.AVAILABLE,
      description: 'Véhicule hybride rechargeable économique et écologique. Parfait pour le programme "Voiture pour chaque famille".',
      images: [
        'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '220 ch',
        autonomieElectrique: '70 km',
        autonomieTotale: '1000 km',
        vitesseMax: '180 km/h',
        couple: '190 Nm',
        batterie: '13.6 kWh',
        chargeRapide: '3.3 kW (AC)',
        consommation: '4.6 L/100km',
        nbPlaces: '5',
        nbPortes: '5',
        volumeCoffre: '502 L',
        longueur: '4605 mm',
        largeur: '1775 mm',
        hauteur: '1470 mm',
        poids: '1520 kg',
        traction: 'Traction avant',
        normeEmission: 'Euro 6',
        garantie: '5 ans / 100 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: true,
        infodivertissement: [
          'Écran tactile 8 pouces',
          'Système audio 6 haut-parleurs',
          'Apple CarPlay',
          'Android Auto',
          'Bluetooth'
        ],
        navigation: [
          'GPS intégré',
          'Navigation vocale',
          'Trafic en temps réel'
        ],
        assistanceConduite: [
          'Toyota Safety Sense 2.0',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Détection des angles morts',
          'Aide au stationnement'
        ],
        connectivite: [
          'Bluetooth',
          'USB',
          'WiFi (optionnel)'
        ],
        securite: [
          '7 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en tissu',
          'Sièges avant chauffants',
          'Climatisation automatique',
          'Éclairage d\'ambiance'
        ],
        interieur: [
          'Volant en cuir',
          'Tableau de bord numérique',
          'Rétroviseurs électriques',
          'Rangement central'
        ],
        exterieur: [
          'Jantes alliage 17 pouces',
          'Phares LED',
          'Feux arrière LED',
          'Rétroviseurs électriques'
        ],
        reservoir: '43 L',
        pneus: '215/45 R17',
        freinage: 'Disques avant, tambours arrière',
        suspension: 'Suspension indépendante',
        eclairage: 'LED avant et arrière',
      },
    },
    {
      brand: 'BMW',
      model: '330e',
      year: 2024,
      price: 55000,
      currency: 'USD',
      mileage: 10000,
      condition: 'occasion',
      fuelType: 'Hybride Rechargeable',
      transmission: 'Automatique',
      color: 'Noir',
      status: VehicleStatus.AVAILABLE,
      description: 'Berline hybride rechargeable BMW alliant performance et efficacité. Éligible FCR et programme famille.',
      images: [
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '292 ch',
        autonomieElectrique: '60 km',
        acceleration: '0-100 km/h en 5.9s',
        eligibleFCR: true,
        eligibleFamilyProgram: true,
      },
    },
    // Véhicules essence/diesel de luxe
    {
      brand: 'Mercedes-Benz',
      model: 'S-Class S500',
      year: 2024,
      price: 120000,
      currency: 'USD',
      mileage: 0,
      condition: 'neuf',
      fuelType: 'Essence',
      transmission: 'Automatique 9G-TRONIC',
      color: 'Noir',
      status: VehicleStatus.AVAILABLE,
      description: 'Berline de luxe Mercedes-Benz S-Class avec toutes les options premium. Parfait pour les Tunisiens non-résidents.',
      images: [
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '435 ch',
        consommation: '8.5 L/100km',
        acceleration: '0-100 km/h en 4.9s',
        vitesseMax: '250 km/h (limitée)',
        couple: '520 Nm',
        cylindree: '2999 cm³',
        nbPlaces: '5',
        nbPortes: '4',
        volumeCoffre: '520 L',
        longueur: '5179 mm',
        largeur: '1921 mm',
        hauteur: '1503 mm',
        poids: '2100 kg',
        traction: 'Propulsion arrière',
        normeEmission: 'Euro 6d',
        garantie: '4 ans / 100 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: false,
        infodivertissement: [
          'Écran MBUX 12.8 pouces OLED',
          'Système audio Burmester 4D',
          'Apple CarPlay',
          'Android Auto',
          'WiFi et 4G LTE',
          'Streaming vidéo'
        ],
        navigation: [
          'Navigation MBUX avec réalité augmentée',
          'Navigation vocale "Hey Mercedes"',
          'Trafic en temps réel'
        ],
        assistanceConduite: [
          'Drive Pilot',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Park assist avec caméras 360°',
          'Détection des angles morts',
          'Assistance au stationnement'
        ],
        connectivite: [
          'WiFi',
          'Bluetooth 5.0',
          'USB-C',
          'Charge sans fil',
          'Application Mercedes me'
        ],
        securite: [
          '9 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Caméras 360°',
          'Système d\'alerte de sortie de voie',
          'Protection active des occupants'
        ],
        confort: [
          'Sièges en cuir Nappa',
          'Sièges avant chauffants, ventilés et massants',
          'Sièges arrière chauffants et massants',
          'Climatisation automatique quadri-zone',
          'Toit panoramique',
          'Éclairage d\'ambiance 64 couleurs',
          'Système audio premium',
          'Ride Control (suspension active)'
        ],
        interieur: [
          'Volant en cuir avec chauffage',
          'Tableau de bord MBUX',
          'Écran arrière pour passagers',
          'Rétroviseurs électriques',
          'Mémoire des positions',
          'Rangement central premium',
          'Cendrier et allume-cigare'
        ],
        exterieur: [
          'Jantes alliage 20 pouces',
          'Phares Digital Light',
          'Feux arrière LED',
          'Rétroviseurs électriques',
          'Grille chromée',
          'Badges S-Class'
        ],
        reservoir: '80 L',
        pneus: '255/45 R20',
        freinage: 'Disques ventilés avant/arrière',
        suspension: 'Suspension pneumatique Airmatic',
        eclairage: 'LED Digital Light avant et arrière',
      },
    },
    {
      brand: 'Audi',
      model: 'A8 L',
      year: 2024,
      price: 110000,
      currency: 'USD',
      mileage: 5000,
      condition: 'occasion',
      fuelType: 'Essence',
      transmission: 'Automatique Tiptronic',
      color: 'Gris',
      status: VehicleStatus.AVAILABLE,
      description: 'Berline de luxe Audi A8 L avec espace intérieur généreux et technologie de pointe.',
      images: [
        'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '340 ch',
        consommation: '9.2 L/100km',
        acceleration: '0-100 km/h en 5.7s',
        vitesseMax: '250 km/h (limitée)',
        couple: '500 Nm',
        cylindree: '2995 cm³',
        nbPlaces: '5',
        nbPortes: '4',
        volumeCoffre: '505 L',
        longueur: '5302 mm',
        largeur: '1945 mm',
        hauteur: '1488 mm',
        poids: '2115 kg',
        traction: 'Intégrale (quattro)',
        normeEmission: 'Euro 6d',
        garantie: '4 ans / 100 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: false,
        infodivertissement: [
          'Écran MMI 10.1 pouces',
          'Système audio Bang & Olufsen',
          'Apple CarPlay',
          'Android Auto',
          'WiFi et 4G LTE'
        ],
        navigation: [
          'Navigation MMI avec cartes 3D',
          'Navigation vocale',
          'Trafic en temps réel'
        ],
        assistanceConduite: [
          'Audi pre sense',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Park assist avec caméras 360°',
          'Détection des angles morts'
        ],
        connectivite: [
          'WiFi',
          'Bluetooth',
          'USB-C',
          'Charge sans fil',
          'Application myAudi'
        ],
        securite: [
          '8 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Caméras 360°'
        ],
        confort: [
          'Sièges en cuir Valcona',
          'Sièges avant chauffants et ventilés',
          'Climatisation automatique tri-zone',
          'Toit panoramique',
          'Éclairage d\'ambiance',
          'Système audio premium'
        ],
        interieur: [
          'Volant en cuir avec chauffage',
          'Tableau de bord numérique',
          'Rétroviseurs électriques',
          'Mémoire des positions'
        ],
        exterieur: [
          'Jantes alliage 20 pouces',
          'Phares Matrix LED',
          'Feux arrière LED',
          'Rétroviseurs électriques'
        ],
        reservoir: '73 L',
        pneus: '265/40 R20',
        freinage: 'Disques ventilés avant/arrière',
        suspension: 'Suspension pneumatique adaptative',
        eclairage: 'LED Matrix avant et arrière',
      },
    },
    {
      brand: 'Range Rover',
      model: 'Sport',
      year: 2023,
      price: 95000,
      currency: 'USD',
      mileage: 15000,
      condition: 'occasion',
      fuelType: 'Diesel',
      transmission: 'Automatique',
      color: 'Blanc',
      status: VehicleStatus.AVAILABLE,
      description: 'SUV de luxe Range Rover Sport avec capacités tout-terrain exceptionnelles.',
      images: [
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '300 ch',
        consommation: '7.5 L/100km',
        acceleration: '0-100 km/h en 6.5s',
        vitesseMax: '225 km/h',
        couple: '700 Nm',
        cylindree: '2996 cm³',
        nbPlaces: '5',
        nbPortes: '5',
        volumeCoffre: '780 L',
        longueur: '4879 mm',
        largeur: '2073 mm',
        hauteur: '1803 mm',
        poids: '2240 kg',
        traction: 'Intégrale permanente',
        normeEmission: 'Euro 6d',
        garantie: '3 ans / 100 000 km',
        eligibleFCR: true,
        eligibleFamilyProgram: false,
        infodivertissement: [
          'Écran tactile 10 pouces',
          'Système audio Meridian',
          'Apple CarPlay',
          'Android Auto',
          'WiFi et 4G LTE'
        ],
        navigation: [
          'Navigation Pivi Pro',
          'Navigation vocale',
          'Trafic en temps réel',
          'Cartes 3D'
        ],
        assistanceConduite: [
          'Terrain Response 2',
          'Freinage d\'urgence automatique',
          'Aide au maintien de voie',
          'Park assist avec caméras 360°',
          'Détection des angles morts',
          'Aide au stationnement'
        ],
        connectivite: [
          'WiFi',
          'Bluetooth',
          'USB-C',
          'Charge sans fil',
          'Application Land Rover'
        ],
        securite: [
          '6 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Détection de fatigue',
          'Caméras 360°',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en cuir Windsor',
          'Sièges avant chauffants et ventilés',
          'Sièges arrière chauffants',
          'Climatisation automatique quadri-zone',
          'Toit panoramique',
          'Éclairage d\'ambiance',
          'Système audio premium'
        ],
        interieur: [
          'Volant en cuir avec chauffage',
          'Tableau de bord numérique',
          'Rétroviseurs électriques',
          'Mémoire des positions',
          'Rangement central'
        ],
        exterieur: [
          'Jantes alliage 21 pouces',
          'Phares LED adaptatifs',
          'Feux arrière LED',
          'Rétroviseurs électriques',
          'Barres de toit',
          'Protection sous châssis'
        ],
        reservoir: '90 L',
        pneus: '275/45 R21',
        freinage: 'Disques ventilés avant/arrière',
        suspension: 'Suspension pneumatique adaptative',
        eclairage: 'LED Matrix avant et arrière',
      },
    },
    // Véhicules pour le programme famille
    {
      brand: 'Renault',
      model: 'Clio V',
      year: 2024,
      price: 18000,
      currency: 'USD',
      mileage: 0,
      condition: 'neuf',
      fuelType: 'Essence',
      transmission: 'Manuelle',
      color: 'Rouge',
      status: VehicleStatus.AVAILABLE,
      description: 'Citadine compacte et économique, parfaite pour le programme "Voiture pour chaque famille". Véhicule neuf éligible.',
      images: [
        'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '100 ch',
        consommation: '5.8 L/100km',
        acceleration: '0-100 km/h en 10.2s',
        vitesseMax: '180 km/h',
        couple: '160 Nm',
        cylindree: '999 cm³',
        nbPlaces: '5',
        nbPortes: '5',
        volumeCoffre: '391 L',
        longueur: '4050 mm',
        largeur: '1798 mm',
        hauteur: '1440 mm',
        poids: '1150 kg',
        traction: 'Traction avant',
        normeEmission: 'Euro 6',
        garantie: '3 ans / 100 000 km',
        eligibleFCR: false,
        eligibleFamilyProgram: true,
        infodivertissement: [
          'Écran tactile 7 pouces',
          'Système audio 4 haut-parleurs',
          'Apple CarPlay',
          'Android Auto',
          'Bluetooth'
        ],
        navigation: [
          'GPS intégré',
          'Navigation vocale'
        ],
        assistanceConduite: [
          'Renault Safety Shield',
          'Freinage d\'urgence automatique',
          'Aide au stationnement',
          'Détection des angles morts'
        ],
        connectivite: [
          'Bluetooth',
          'USB'
        ],
        securite: [
          '6 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en tissu',
          'Climatisation manuelle',
          'Éclairage d\'ambiance'
        ],
        interieur: [
          'Volant en cuir',
          'Tableau de bord numérique',
          'Rétroviseurs électriques'
        ],
        exterieur: [
          'Jantes alliage 16 pouces',
          'Phares LED',
          'Feux arrière LED',
          'Rétroviseurs électriques'
        ],
        reservoir: '40 L',
        pneus: '195/55 R16',
        freinage: 'Disques avant, tambours arrière',
        suspension: 'Suspension indépendante',
        eclairage: 'LED avant et arrière',
      },
    },
    {
      brand: 'Peugeot',
      model: '208',
      year: 2023,
      price: 16000,
      currency: 'USD',
      mileage: 20000,
      condition: 'occasion',
      fuelType: 'Essence',
      transmission: 'Manuelle',
      color: 'Bleu',
      status: VehicleStatus.AVAILABLE,
      description: 'Citadine Peugeot 208 d\'occasion en excellent état. Éligible au programme "Voiture pour chaque famille".',
      images: [
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: '100 ch',
        consommation: '5.5 L/100km',
        acceleration: '0-100 km/h en 10.5s',
        vitesseMax: '180 km/h',
        couple: '145 Nm',
        cylindree: '1199 cm³',
        nbPlaces: '5',
        nbPortes: '5',
        volumeCoffre: '311 L',
        longueur: '4055 mm',
        largeur: '1745 mm',
        hauteur: '1430 mm',
        poids: '1080 kg',
        traction: 'Traction avant',
        normeEmission: 'Euro 6',
        garantie: '2 ans / 100 000 km',
        eligibleFCR: false,
        eligibleFamilyProgram: true,
        infodivertissement: [
          'Écran tactile 7 pouces',
          'Système audio 4 haut-parleurs',
          'Apple CarPlay',
          'Android Auto',
          'Bluetooth'
        ],
        navigation: [
          'GPS intégré',
          'Navigation vocale'
        ],
        assistanceConduite: [
          'Peugeot Safety Plus',
          'Freinage d\'urgence automatique',
          'Aide au stationnement',
          'Détection des angles morts'
        ],
        connectivite: [
          'Bluetooth',
          'USB'
        ],
        securite: [
          '6 airbags',
          'ESP',
          'ABS avec EBD',
          'Aide au freinage d\'urgence',
          'Système d\'alerte de sortie de voie'
        ],
        confort: [
          'Sièges en tissu',
          'Climatisation manuelle',
          'Éclairage d\'ambiance'
        ],
        interieur: [
          'Volant en cuir',
          'Tableau de bord numérique',
          'Rétroviseurs électriques'
        ],
        exterieur: [
          'Jantes alliage 16 pouces',
          'Phares LED',
          'Feux arrière LED',
          'Rétroviseurs électriques'
        ],
        reservoir: '44 L',
        pneus: '185/65 R15',
        freinage: 'Disques avant, tambours arrière',
        suspension: 'Suspension indépendante',
        eclairage: 'LED avant et arrière',
      },
    },
    // Véhicules chinois
    {
      brand: 'BYD',
      model: 'Han EV',
      year: 2024,
      price: 45000,
      currency: 'USD',
      mileage: Math.floor(Math.random() * 5000),
      condition: Math.random() > 0.5 ? 'neuf' : 'occasion', // Peut être neuf ou occasion
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: ['Noir', 'Blanc', 'Rouge', 'Bleu', 'Argent'][Math.floor(Math.random() * 5)],
      status: VehicleStatus.AVAILABLE,
      description: 'Berline électrique premium BYD Han avec technologie de pointe et autonomie exceptionnelle. Import direct de Chine.',
      images: [
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${300 + Math.floor(Math.random() * 200)} ch`,
        autonomie: `${500 + Math.floor(Math.random() * 200)} km`,
        acceleration: `0-100 km/h en ${3.5 + Math.random() * 2}s`,
        eligibleFCR: Math.random() > 0.3,
        eligibleFamilyProgram: Math.random() > 0.7,
      },
    },
    {
      brand: 'BYD',
      model: 'Tang DM-i',
      year: 2023 + Math.floor(Math.random() * 2),
      price: 35000 + Math.floor(Math.random() * 15000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 30000),
      condition: 'occasion',
      fuelType: 'Hybride Rechargeable',
      transmission: 'Automatique',
      color: ['Noir', 'Blanc', 'Gris', 'Bleu'][Math.floor(Math.random() * 4)],
      status: VehicleStatus.AVAILABLE,
      description: 'SUV hybride rechargeable BYD Tang avec espace généreux et technologie avancée. Excellent rapport qualité-prix.',
      images: [
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${250 + Math.floor(Math.random() * 150)} ch`,
        autonomieElectrique: `${80 + Math.floor(Math.random() * 40)} km`,
        autonomieTotale: `${900 + Math.floor(Math.random() * 200)} km`,
        eligibleFCR: Math.random() > 0.2,
        eligibleFamilyProgram: Math.random() > 0.6,
      },
    },
    {
      brand: 'Geely',
      model: 'Coolray',
      year: 2023 + Math.floor(Math.random() * 2),
      price: 22000 + Math.floor(Math.random() * 8000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 25000),
      condition: 'occasion',
      fuelType: 'Essence',
      transmission: ['Automatique', 'Manuelle'][Math.floor(Math.random() * 2)],
      color: ['Rouge', 'Blanc', 'Noir', 'Bleu', 'Orange'][Math.floor(Math.random() * 5)],
      status: VehicleStatus.AVAILABLE,
      description: 'SUV compact Geely Coolray avec design moderne et équipements complets. Import direct de Chine.',
      images: [
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${150 + Math.floor(Math.random() * 50)} ch`,
        consommation: `${7 + Math.random() * 2} L/100km`,
        acceleration: `0-100 km/h en ${8 + Math.random() * 2}s`,
        eligibleFCR: Math.random() > 0.4,
        eligibleFamilyProgram: Math.random() > 0.5,
      },
    },
    {
      brand: 'MG',
      model: 'ZS EV',
      year: 2024,
      price: 28000 + Math.floor(Math.random() * 7000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 10000),
      condition: Math.random() > 0.3 ? 'occasion' : 'neuf', // Principalement occasion
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: ['Blanc', 'Noir', 'Bleu', 'Rouge'][Math.floor(Math.random() * 4)],
      status: VehicleStatus.AVAILABLE,
      description: 'SUV électrique MG ZS avec autonomie correcte et prix attractif. Parfait pour la ville et les trajets quotidiens.',
      images: [
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${140 + Math.floor(Math.random() * 30)} ch`,
        autonomie: `${350 + Math.floor(Math.random() * 100)} km`,
        acceleration: `0-100 km/h en ${8 + Math.random() * 2}s`,
        eligibleFCR: Math.random() > 0.3,
        eligibleFamilyProgram: Math.random() > 0.6,
      },
    },
    {
      brand: 'Chery',
      model: 'Tiggo 8 Pro',
      year: 2023 + Math.floor(Math.random() * 2),
      price: 30000 + Math.floor(Math.random() * 10000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 20000),
      condition: 'occasion',
      fuelType: 'Essence',
      transmission: 'Automatique',
      color: ['Noir', 'Blanc', 'Gris', 'Bleu'][Math.floor(Math.random() * 4)],
      status: VehicleStatus.AVAILABLE,
      description: 'Grand SUV Chery Tiggo 8 Pro avec 7 places et équipements premium. Excellent rapport qualité-prix pour les familles nombreuses.',
      images: [
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${180 + Math.floor(Math.random() * 50)} ch`,
        consommation: `${8 + Math.random() * 2} L/100km`,
        acceleration: `0-100 km/h en ${9 + Math.random() * 2}s`,
        eligibleFCR: Math.random() > 0.3,
        eligibleFamilyProgram: Math.random() > 0.4,
      },
    },
    {
      brand: 'Great Wall',
      model: 'Haval H6',
      year: 2023 + Math.floor(Math.random() * 2),
      price: 25000 + Math.floor(Math.random() * 10000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 35000),
      condition: 'occasion',
      fuelType: ['Essence', 'Hybride'][Math.floor(Math.random() * 2)],
      transmission: 'Automatique',
      color: ['Blanc', 'Noir', 'Gris', 'Rouge', 'Bleu'][Math.floor(Math.random() * 5)],
      status: VehicleStatus.AVAILABLE,
      description: 'SUV compact Great Wall Haval H6 avec design moderne et technologies avancées. Très populaire en Chine.',
      images: [
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${160 + Math.floor(Math.random() * 60)} ch`,
        consommation: `${7.5 + Math.random() * 2} L/100km`,
        acceleration: `0-100 km/h en ${9 + Math.random() * 2}s`,
        eligibleFCR: Math.random() > 0.4,
        eligibleFamilyProgram: Math.random() > 0.5,
      },
    },
    {
      brand: 'NIO',
      model: 'ES6',
      year: 2024,
      price: 55000 + Math.floor(Math.random() * 15000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 8000),
      condition: Math.random() > 0.4 ? 'occasion' : 'neuf', // Peut être neuf ou occasion
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: ['Noir', 'Blanc', 'Bleu', 'Argent'][Math.floor(Math.random() * 4)],
      status: VehicleStatus.AVAILABLE,
      description: 'SUV électrique premium NIO ES6 avec technologie de pointe et système de changement de batterie. Luxe et innovation.',
      images: [
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${400 + Math.floor(Math.random() * 200)} ch`,
        autonomie: `${450 + Math.floor(Math.random() * 150)} km`,
        acceleration: `0-100 km/h en ${4.5 + Math.random() * 1.5}s`,
        eligibleFCR: Math.random() > 0.2,
        eligibleFamilyProgram: false,
      },
    },
    {
      brand: 'XPeng',
      model: 'P7',
      year: 2024,
      price: 40000 + Math.floor(Math.random() * 12000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 12000),
      condition: Math.random() > 0.3 ? 'occasion' : 'neuf', // Principalement occasion
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: ['Noir', 'Blanc', 'Gris', 'Bleu'][Math.floor(Math.random() * 4)],
      status: VehicleStatus.AVAILABLE,
      description: 'Berline électrique XPeng P7 avec conduite autonome avancée et design futuriste. Technologie de pointe chinoise.',
      images: [
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${300 + Math.floor(Math.random() * 150)} ch`,
        autonomie: `${550 + Math.floor(Math.random() * 100)} km`,
        acceleration: `0-100 km/h en ${4.3 + Math.random() * 1.5}s`,
        eligibleFCR: Math.random() > 0.25,
        eligibleFamilyProgram: false,
      },
    },
    {
      brand: 'Lynk & Co',
      model: '01',
      year: 2023 + Math.floor(Math.random() * 2),
      price: 32000 + Math.floor(Math.random() * 10000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 28000),
      condition: 'occasion',
      fuelType: ['Essence', 'Hybride'][Math.floor(Math.random() * 2)],
      transmission: 'Automatique',
      color: ['Noir', 'Blanc', 'Bleu', 'Rouge', 'Gris'][Math.floor(Math.random() * 5)],
      status: VehicleStatus.AVAILABLE,
      description: 'SUV compact Lynk & Co 01 avec design scandinave et technologie chinoise. Marque premium issue de Geely.',
      images: [
        'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${190 + Math.floor(Math.random() * 60)} ch`,
        consommation: `${7 + Math.random() * 2} L/100km`,
        acceleration: `0-100 km/h en ${7.5 + Math.random() * 2}s`,
        eligibleFCR: Math.random() > 0.3,
        eligibleFamilyProgram: Math.random() > 0.6,
      },
    },
    {
      brand: 'Wuling',
      model: 'Hongguang Mini EV',
      year: 2024,
      price: 5000 + Math.floor(Math.random() * 3000),
      currency: 'USD',
      mileage: Math.floor(Math.random() * 15000),
      condition: 'occasion',
      fuelType: 'Électrique',
      transmission: 'Automatique',
      color: ['Blanc', 'Rose', 'Bleu', 'Jaune', 'Vert'][Math.floor(Math.random() * 5)],
      status: VehicleStatus.AVAILABLE,
      description: 'Micro-voiture électrique Wuling ultra-compacte et économique. Parfaite pour la ville. Prix très attractif.',
      images: [
        'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&q=90&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200&q=90&auto=format&fit=crop',
      ],
      technicalInfo: {
        puissance: `${20 + Math.floor(Math.random() * 10)} ch`,
        autonomie: `${120 + Math.floor(Math.random() * 50)} km`,
        acceleration: `0-50 km/h en ${6 + Math.random() * 2}s`,
        eligibleFCR: false,
        eligibleFamilyProgram: Math.random() > 0.3,
      },
    },
  ]

  for (const vehicle of vehicles) {
    // Convert descriptions to multilingual format
    const vehicleData: any = {
      ...vehicle,
      description: vehicle.description ? toMultilingual(vehicle.description) : undefined,
      businessUnit: BusinessUnit.TRADING,
    }
    
    // Only add descriptionIA if it exists in the vehicle object
    if ('descriptionIA' in vehicle && vehicle.descriptionIA) {
      vehicleData.descriptionIA = toMultilingual(vehicle.descriptionIA as string)
    }
    
    await prisma.vehicle.create({
      data: vehicleData,
    })
  }

  console.log(`✅ Created ${vehicles.length} vehicles`)

  // Create sample dossiers
  console.log('📁 Creating sample dossiers...')
  
  const dossier1 = await prisma.dossier.create({
    data: {
      userId: client.id,
      vehicleId: (await prisma.vehicle.findFirst({ where: { brand: 'Tesla' } }))?.id,
      businessUnit: BusinessUnit.AMEN,
      status: 'EN_COURS',
      notes: 'Dossier en cours de traitement pour import FCR',
      timeline: [
        { date: new Date().toISOString(), status: 'NOUVEAU', note: 'Dossier créé' },
        { date: new Date().toISOString(), status: 'EN_COURS', note: 'Vérification des documents' },
      ],
    },
  })

  console.log(`✅ Created ${1} dossier`)

  // Create articles
  console.log('📰 Creating articles...')
  const articles = [
    {
      title: "Les Tendances Automobiles 2025 : Vers une Mobilité Plus Durable",
      slug: "tendances-automobiles-2025",
      excerpt: "Découvrez les dernières tendances du marché automobile en 2025, avec un focus sur les véhicules électriques et hybrides rechargeables.",
      content: `
        <h2>L'Évolution du Marché Automobile</h2>
        <p>Le marché automobile connaît une transformation majeure en 2025, avec une orientation claire vers la mobilité durable. Les constructeurs investissent massivement dans les technologies électriques et hybrides rechargeables.</p>
        
        <h3>Les Véhicules Électriques en Tunisie</h3>
        <p>Pour les Tunisiens non-résidents souhaitant importer un véhicule électrique, notre partenaire <strong>Amen Global Assistance en Tunisie</strong> prend en charge toutes les formalités administratives. Trading campany vous accompagne dans la sélection et la vente de votre véhicule électrique.</p>
        
        <h3>Les Avantages des Véhicules Hybrides Rechargeables</h3>
        <p>Les véhicules hybrides rechargeables offrent le meilleur des deux mondes : autonomie électrique pour les trajets quotidiens et moteur thermique pour les longs trajets. Notre collection comprend une sélection soigneusement choisie de ces véhicules.</p>
        
        <h3>Conclusion</h3>
        <p>Le marché automobile évolue rapidement vers une mobilité plus durable. Trading campany reste à votre disposition pour vous aider à trouver le véhicule qui correspond à vos besoins et à vos valeurs.</p>
      `,
      category: ArticleCategory.ACTUALITES_MARCHE,
      author: "Équipe Trading campany",
      publishedAt: new Date(),
      status: ArticleStatus.PUBLISHED,
      image: "https://images.unsplash.com/photo-1492144534655-ae79c2c03457?w=1200",
    },
    {
      title: "Guide Complet : Comment Choisir Votre Véhicule de Luxe",
      slug: "guide-choisir-vehicule-luxe",
      excerpt: "Un guide complet pour vous aider à choisir le véhicule de luxe qui correspond parfaitement à vos besoins et à votre style de vie.",
      content: `
        <h2>Introduction</h2>
        <p>Choisir un véhicule de luxe est une décision importante qui nécessite une réflexion approfondie. Ce guide vous accompagne dans votre processus de sélection.</p>
        
        <h3>1. Définir Vos Besoins</h3>
        <p>Avant de commencer votre recherche, il est essentiel de définir vos besoins : usage quotidien, nombre de passagers, type de trajets, budget, etc.</p>
        
        <h3>2. Électrique, Hybride ou Thermique ?</h3>
        <p>Chaque type de motorisation a ses avantages. Les véhicules électriques sont idéaux pour un usage urbain, tandis que les hybrides rechargeables offrent plus de flexibilité.</p>
        
        <h3>3. Neuf ou Occasion ?</h3>
        <p>Trading campany propose une sélection de véhicules neufs et d'occasion, tous soigneusement vérifiés pour garantir leur qualité.</p>
        
        <h3>4. Le Processus d'Achat</h3>
        <p>Une fois votre véhicule sélectionné, Trading campany vous accompagne dans la vente et vous oriente vers <strong>Amen Global Assistance en Tunisie</strong> pour toutes les formalités administratives nécessaires à l'import.</p>
        
        <h3>Conclusion</h3>
        <p>Choisir un véhicule de luxe est un investissement important. Notre équipe est là pour vous conseiller et vous accompagner à chaque étape.</p>
      `,
      category: ArticleCategory.CONSEILS_ACHAT,
      author: "Équipe Trading campany",
      publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      image: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200",
    },
    {
      title: "Nouveautés 2025 : Les Derniers Modèles Disponibles",
      slug: "nouveautes-2025-derniers-modeles",
      excerpt: "Découvrez les derniers modèles de véhicules de luxe disponibles dans notre collection, avec les dernières innovations technologiques.",
      content: `
        <h2>Les Nouveautés de 2025</h2>
        <p>L'année 2025 apporte son lot de nouveautés dans le secteur automobile, avec des modèles toujours plus innovants et performants.</p>
        
        <h3>Véhicules Électriques</h3>
        <p>Les constructeurs continuent d'enrichir leur gamme électrique avec des modèles offrant une autonomie accrue et des temps de charge réduits.</p>
        
        <h3>Véhicules Hybrides Rechargeables</h3>
        <p>Les hybrides rechargeables évoluent également, avec des batteries plus performantes et des moteurs thermiques optimisés.</p>
        
        <h3>Notre Collection</h3>
        <p>Trading campany sélectionne rigoureusement les meilleurs véhicules disponibles sur le marché. Notre collection est régulièrement mise à jour avec les derniers modèles.</p>
        
        <h3>Comment Procéder ?</h3>
        <p>Si vous êtes intéressé par l'un de nos véhicules, contactez-nous pour plus d'informations. Nous vous accompagnerons dans la sélection et la vente, et vous orienterons vers <strong>Amen Global Assistance en Tunisie</strong> pour les formalités d'import si nécessaire.</p>
      `,
      category: ArticleCategory.NOUVEAUTES,
      author: "Équipe Trading campany",
      publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      image: "https://images.unsplash.com/photo-1617788138017-80ad40651399?w=1200",
    },
    {
      title: "Régime FCR : Tout ce que Vous Devez Savoir",
      slug: "regime-fcr-tout-savoir",
      excerpt: "Un guide complet sur le régime FCR pour les Tunisiens non-résidents souhaitant importer un véhicule de luxe.",
      content: `
        <h2>Qu'est-ce que le Régime FCR ?</h2>
        <p>Le régime FCR (Francs Convertibles Repatriés) permet aux Tunisiens non-résidents d'importer des véhicules avec des avantages fiscaux significatifs.</p>
        
        <h3>Les Conditions d'Éligibilité</h3>
        <p>Pour bénéficier du régime FCR, vous devez être Tunisien non-résident et respecter certaines conditions spécifiques.</p>
        
        <h3>Le Processus</h3>
        <p><strong>Trading campany</strong> vend les véhicules éligibles au régime FCR. Une fois votre véhicule sélectionné et acheté, notre partenaire <strong>Amen Global Assistance en Tunisie</strong> prend en charge toutes les formalités administratives, douanières et fiscales liées au régime FCR.</p>
        
        <h3>Les Avantages</h3>
        <p>Le régime FCR offre des avantages fiscaux importants, permettant d'importer des véhicules de luxe à des conditions préférentielles.</p>
        
        <h3>Notre Accompagnement</h3>
        <p>Trading campany vous guide dans la sélection de votre véhicule et vous met en relation avec Amen Global Assistance pour le traitement de votre dossier FCR.</p>
      `,
      category: ArticleCategory.GUIDES_PRATIQUES,
      author: "Équipe Trading campany",
      publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      image: "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=1200",
    },
    {
      title: "Véhicules Électriques vs Hybrides : Lequel Choisir ?",
      slug: "electriques-vs-hybrides-quel-choisir",
      excerpt: "Comparaison détaillée entre véhicules électriques et hybrides rechargeables pour vous aider à faire le bon choix.",
      content: `
        <h2>Véhicules Électriques</h2>
        <p>Les véhicules 100% électriques offrent une expérience de conduite silencieuse et zéro émission. Ils sont idéaux pour un usage urbain et des trajets quotidiens.</p>
        
        <h3>Avantages</h3>
        <ul>
          <li>Zéro émission</li>
          <li>Coûts d'entretien réduits</li>
          <li>Conduite silencieuse</li>
          <li>Avantages fiscaux en Tunisie</li>
        </ul>
        
        <h2>Véhicules Hybrides Rechargeables</h2>
        <p>Les hybrides rechargeables combinent un moteur électrique et un moteur thermique, offrant flexibilité et autonomie étendue.</p>
        
        <h3>Avantages</h3>
        <ul>
          <li>Autonomie électrique pour trajets courts</li>
          <li>Moteur thermique pour longs trajets</li>
          <li>Flexibilité maximale</li>
          <li>Avantages fiscaux également disponibles</li>
        </ul>
        
        <h3>Notre Conseil</h3>
        <p>Le choix dépend de votre usage. Pour un usage principalement urbain, l'électrique est idéal. Pour une utilisation mixte, l'hybride rechargeable offre plus de flexibilité.</p>
        
        <h3>Import en Tunisie</h3>
        <p>Pour les Tunisiens non-résidents, <strong>Amen Global Assistance en Tunisie</strong> gère toutes les formalités d'import de véhicules électriques et hybrides rechargeables. Trading campany vous accompagne dans la sélection et la vente de votre véhicule.</p>
      `,
      category: ArticleCategory.CONSEILS_ACHAT,
      author: "Équipe Trading campany",
      publishedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      image: "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200",
    },
  ]

  for (const articleData of articles) {
    await prisma.article.create({
      data: {
        ...articleData,
        businessUnit: BusinessUnit.TRADING,
        title: createMultilingualText(articleData.title),
        excerpt: articleData.excerpt ? createMultilingualText(articleData.excerpt) : undefined,
        content: createMultilingualText(articleData.content),
      },
    })
  }

  console.log(`✅ Created ${articles.length} articles`)

  // Create Amen articles (Veille Légale)
  console.log('📰 Creating Amen articles (Veille Légale)...')
  const amenArticles = [
    {
      title: "Tout savoir sur l'exonération de douane pour les voitures électriques en 2025",
      slug: "exoneration-douane-voitures-electriques-2025",
      excerpt: "Découvrez les dernières dispositions légales concernant l'exonération totale des droits de douane pour les véhicules électriques importés par les Tunisiens Résidents à l'Étranger.",
      image: "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1200&q=90&auto=format&fit=crop",
      content: `
        <h2>Exonération Douanière 2025 : Les Nouvelles Dispositions</h2>
        <p>En 2025, la législation tunisienne maintient et renforce les avantages fiscaux pour les véhicules électriques importés par les Tunisiens Résidents à l'Étranger (TRE).</p>
        
        <h3>Portée de l'Exonération</h3>
        <p>Les véhicules 100% électriques bénéficient d'une <strong>exonération totale des droits de douane</strong>, ce qui représente une économie significative pouvant atteindre plusieurs dizaines de milliers de dinars tunisiens.</p>
        
        <h3>Conditions d'Éligibilité</h3>
        <ul>
          <li>Être Tunisien Résident à l'Étranger (TRE)</li>
          <li>Véhicule 100% électrique (batterie uniquement)</li>
          <li>Respect des normes techniques tunisiennes</li>
          <li>Conformité aux normes Euro en vigueur</li>
        </ul>
        
        <h3>Processus d'Import</h3>
        <p>Notre cabinet <strong>Amen Global Assistance</strong> vous accompagne dans toutes les démarches :</p>
        <ul>
          <li>Vérification préalable de l'éligibilité</li>
          <li>Montage du dossier d'exonération</li>
          <li>Gestion des formalités douanières</li>
          <li>Suivi jusqu'à la réception du véhicule</li>
        </ul>
        
        <h3>Économies Réalisables</h3>
        <p>Pour un véhicule électrique d'une valeur de 50 000 USD, l'exonération peut représenter une économie de plus de 15 000 TND en droits de douane. Cette mesure incitative s'inscrit dans la politique tunisienne de transition énergétique.</p>
        
        <h3>Notre Expertise</h3>
        <p>Amen Global Assistance maîtrise parfaitement ces procédures et garantit une gestion optimale de votre dossier pour maximiser vos économies tout en respectant la réglementation en vigueur.</p>
      `,
      category: ArticleCategory.FISCAL,
      author: "Amen Global Assistance",
      publishedAt: new Date(),
      status: ArticleStatus.PUBLISHED,
      views: 125,
    },
    {
      title: "FCR : Les erreurs fatales à éviter lors du transfert bancaire",
      slug: "fcr-erreurs-transfert-bancaire",
      excerpt: "Guide pratique pour éviter les erreurs courantes lors des transferts bancaires dans le cadre du régime FCR. Conseils d'experts pour sécuriser vos transactions.",
      image: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&q=90&auto=format&fit=crop",
      content: `
        <h2>Les Pièges du Transfert Bancaire FCR</h2>
        <p>Le transfert bancaire est une étape critique du processus FCR. Une erreur à ce stade peut compromettre l'ensemble de votre dossier. Voici les erreurs à absolument éviter.</p>
        
        <h3>Erreur #1 : Transfert Direct Sans Conformité</h3>
        <p><strong>Le problème :</strong> Effectuer un transfert direct sans respecter les procédures de change réglementaires.</p>
        <p><strong>La solution :</strong> Notre équipe vous guide sur les procédures légales de change et de transfert pour garantir une conformité totale.</p>
        
        <h3>Erreur #2 : Montant Incorrect</h3>
        <p><strong>Le problème :</strong> Transférer un montant qui ne correspond pas exactement à la facture proforma ou commerciale.</p>
        <p><strong>La solution :</strong> Vérification préalable de tous les montants avant transfert. Nous validons chaque étape avec vous.</p>
        
        <h3>Erreur #3 : Délai de Transfert Non Respecté</h3>
        <p><strong>Le problème :</strong> Effectuer le transfert en dehors des délais réglementaires, compromettant l'éligibilité FCR.</p>
        <p><strong>La solution :</strong> Planification et suivi rigoureux des délais. Nous vous alertons sur les échéances critiques.</p>
        
        <h3>Erreur #4 : Documentation Incomplète</h3>
        <p><strong>Le problème :</strong> Ne pas fournir tous les justificatifs bancaires nécessaires pour le dossier FCR.</p>
        <p><strong>La solution :</strong> Checklist complète des documents requis. Nous préparons avec vous tous les justificatifs nécessaires.</p>
        
        <h3>Notre Accompagnement</h3>
        <p>Amen Global Assistance vous accompagne à chaque étape du transfert bancaire pour éviter ces erreurs et garantir la conformité totale de votre dossier FCR.</p>
      `,
      category: ArticleCategory.CONSEILS,
      author: "Amen Global Assistance",
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      views: 89,
    },
    {
      title: "Pourquoi choisir l'hybride rechargeable pour votre retour en Tunisie ?",
      slug: "hybride-rechargeable-retour-tunisie",
      excerpt: "Analyse approfondie des avantages des véhicules hybrides rechargeables pour les Tunisiens Résidents à l'Étranger qui prévoient de retourner vivre en Tunisie.",
      image: "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200&q=90&auto=format&fit=crop",
      content: `
        <h2>L'Hybride Rechargeable : Le Choix Stratégique</h2>
        <p>Pour les Tunisiens Résidents à l'Étranger qui planifient leur retour en Tunisie, le véhicule hybride rechargeable représente souvent le choix le plus judicieux.</p>
        
        <h3>Avantages Fiscaux</h3>
        <p>Les véhicules hybrides rechargeables bénéficient également d'exonérations douanières significatives, bien que généralement inférieures à celles des véhicules 100% électriques. Ces avantages peuvent représenter des économies substantielles.</p>
        
        <h3>Flexibilité d'Usage</h3>
        <p>L'hybride rechargeable offre une flexibilité unique :</p>
        <ul>
          <li><strong>Mode électrique :</strong> Pour les trajets quotidiens en ville (autonomie typique : 50-80 km)</li>
          <li><strong>Mode hybride :</strong> Optimisation automatique de la consommation</li>
          <li><strong>Mode thermique :</strong> Pour les longs trajets sans contrainte de recharge</li>
        </ul>
        
        <h3>Adaptation au Contexte Tunisien</h3>
        <p>En Tunisie, où l'infrastructure de recharge électrique est encore en développement, l'hybride rechargeable offre le meilleur compromis :</p>
        <ul>
          <li>Autonomie électrique pour les trajets urbains quotidiens</li>
          <li>Indépendance énergétique grâce au moteur thermique</li>
          <li>Réduction significative de la consommation de carburant</li>
        </ul>
        
        <h3>Économies à Long Terme</h3>
        <p>Sur une période de 5 ans, un véhicule hybride rechargeable peut générer des économies de carburant de 40 à 60% par rapport à un véhicule thermique équivalent, tout en bénéficiant d'avantages fiscaux à l'importation.</p>
        
        <h3>Notre Conseil Expert</h3>
        <p>Amen Global Assistance vous aide à évaluer si l'hybride rechargeable correspond à votre profil d'usage et vous accompagne dans l'optimisation fiscale de votre importation.</p>
      `,
      category: ArticleCategory.CONSEILS,
      author: "Amen Global Assistance",
      publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      views: 156,
    },
    {
      title: "Nouvelles réglementations douanières 2025 : Ce qui change pour les TRE",
      slug: "nouvelles-reglementations-douanieres-2025",
      excerpt: "Synthèse des nouvelles réglementations douanières tunisiennes entrées en vigueur en 2025 et leur impact sur les importations de véhicules par les Tunisiens Résidents à l'Étranger.",
      image: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1200&q=90&auto=format&fit=crop",
      content: `
        <h2>Évolutions Réglementaires 2025</h2>
        <p>L'année 2025 apporte plusieurs modifications importantes dans la réglementation douanière tunisienne concernant l'importation de véhicules par les Tunisiens Résidents à l'Étranger.</p>
        
        <h3>Modifications des Procédures</h3>
        <p>Les procédures douanières ont été simplifiées pour certains types de véhicules, notamment les véhicules électriques et hybrides rechargeables, dans le cadre de la politique de transition énergétique.</p>
        
        <h3>Nouvelles Exigences Documentaires</h3>
        <p>Certains documents sont désormais obligatoires :</p>
        <ul>
          <li>Certificat de conformité technique renforcé</li>
          <li>Justificatifs d'origine du véhicule</li>
          <li>Déclarations environnementales</li>
        </ul>
        
        <h3>Délais de Traitement</h3>
        <p>Les délais de traitement des dossiers ont été optimisés pour les véhicules propres, avec une réduction moyenne de 20% des temps d'attente.</p>
        
        <h3>Impact sur les Coûts</h3>
        <p>Les nouvelles réglementations maintiennent et renforcent les avantages fiscaux pour les véhicules électriques et hybrides, tout en clarifiant les procédures.</p>
        
        <h3>Notre Veille Réglementaire</h3>
        <p>Amen Global Assistance suit en permanence l'évolution de la réglementation pour vous garantir une conformité totale et une optimisation maximale de vos dossiers.</p>
      `,
      category: ArticleCategory.REGLEMENTATION,
      author: "Amen Global Assistance",
      publishedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      views: 203,
    },
    {
      title: "Optimisation fiscale : Maximiser vos économies sur l'import de véhicules",
      slug: "optimisation-fiscale-maximiser-economies-import",
      excerpt: "Stratégies d'optimisation fiscale pour maximiser vos économies lors de l'importation de véhicules en Tunisie. Conseils d'experts en fiscalité douanière.",
      image: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=1200&q=90&auto=format&fit=crop",
      content: `
        <h2>Stratégies d'Optimisation Fiscale</h2>
        <p>L'optimisation fiscale de votre importation de véhicule nécessite une connaissance approfondie de la législation tunisienne et une planification stratégique.</p>
        
        <h3>Choix du Type de Véhicule</h3>
        <p>Le choix entre véhicule électrique, hybride rechargeable ou thermique a un impact direct sur vos économies fiscales :</p>
        <ul>
          <li><strong>Électrique :</strong> Exonération jusqu'à 100%</li>
          <li><strong>Hybride rechargeable :</strong> Exonération partielle (50-80%)</li>
          <li><strong>Thermique :</strong> Régime FCR avec avantages spécifiques</li>
        </ul>
        
        <h3>Timing de l'Import</h3>
        <p>Le moment de l'importation peut influencer les avantages fiscaux disponibles. Certaines mesures incitatives sont temporaires ou soumises à des quotas.</p>
        
        <h3>Structure du Dossier</h3>
        <p>Une préparation optimale du dossier permet de maximiser les avantages :</p>
        <ul>
          <li>Justificatifs complets et conformes</li>
          <li>Valuation précise du véhicule</li>
          <li>Respect des procédures administratives</li>
        </ul>
        
        <h3>Notre Expertise</h3>
        <p>Amen Global Assistance analyse votre situation spécifique et vous propose la stratégie d'optimisation fiscale la plus adaptée à votre profil et à votre projet.</p>
      `,
      category: ArticleCategory.FISCAL,
      author: "Amen Global Assistance",
      publishedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      views: 178,
    },
    {
      title: "Opportunités 2025 : Les meilleurs moments pour importer votre véhicule",
      slug: "opportunites-2025-meilleurs-moments-importer",
      excerpt: "Analyse des opportunités et des périodes optimales pour importer votre véhicule en 2025, en tenant compte des évolutions réglementaires et fiscales.",
      image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&q=90&auto=format&fit=crop",
      content: `
        <h2>Calendrier des Opportunités 2025</h2>
        <p>L'année 2025 présente plusieurs fenêtres d'opportunité pour optimiser votre importation de véhicule en Tunisie.</p>
        
        <h3>Premier Trimestre : Mesures Incitatives Renforcées</h3>
        <p>Le premier trimestre 2025 voit le renforcement des mesures incitatives pour les véhicules propres, avec des exonérations douanières maximales.</p>
        
        <h3>Deuxième Trimestre : Clarification Réglementaire</h3>
        <p>Les nouvelles réglementations sont pleinement opérationnelles, offrant plus de prévisibilité dans les procédures.</p>
        
        <h3>Troisième et Quatrième Trimestres : Stabilité</h3>
        <p>Période de stabilité réglementaire, idéale pour planifier votre importation avec sérénité.</p>
        
        <h3>Facteurs à Considérer</h3>
        <ul>
          <li>Disponibilité des véhicules sur le marché</li>
          <li>Évolutions des taux de change</li>
          <li>Modifications réglementaires potentielles</li>
          <li>Délais de traitement administratif</li>
        </ul>
        
        <h3>Notre Conseil</h3>
        <p>Amen Global Assistance vous aide à identifier le moment optimal pour votre projet d'importation en fonction de votre situation personnelle et des opportunités du marché.</p>
      `,
      category: ArticleCategory.OPPORTUNITES,
      author: "Amen Global Assistance",
      publishedAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
      status: ArticleStatus.PUBLISHED,
      views: 142,
    },
  ]

  for (const articleData of amenArticles) {
    await prisma.article.create({
      data: {
        ...articleData,
        businessUnit: BusinessUnit.AMEN,
        title: createMultilingualText(articleData.title),
        excerpt: articleData.excerpt ? createMultilingualText(articleData.excerpt) : undefined,
        content: createMultilingualText(articleData.content),
      },
    })
  }

  console.log(`✅ Created ${amenArticles.length} Amen articles`)

  // Seed notifications
  console.log('🔔 Seeding notifications...')
  
  // Vérifier si des workflows existent, sinon en créer
  const existingWorkflows = await prisma.saleWorkflow.findMany({
    take: 5,
    include: {
      sale: {
        include: {
          client: true,
        },
      },
    },
  })

  let workflows = existingWorkflows

  // Si aucun workflow n'existe, créer des ventes et workflows de test
  if (workflows.length === 0) {
    console.log('   Creating test sales and workflows...')
    
    const testSales = []
    for (let i = 1; i <= 3; i++) {
      const sale = await prisma.sale.create({
        data: {
          saleNumber: `SALE-2025-${String(i).padStart(4, '0')}`,
          saleType: i % 2 === 0 ? SaleType.TRIANGULAIRE : SaleType.DIRECTE,
          amount: 50000 + i * 10000,
          currency: 'USD',
          saleDate: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000),
          clientId: client.id,
          businessUnit: BusinessUnit.TRADING,
        },
      })
      testSales.push(sale)
    }

    // Créer des workflows pour ces ventes
    for (const sale of testSales) {
      const workflow = await prisma.saleWorkflow.create({
        data: {
          saleId: sale.id,
          currentStep: 'ORDER_PLACED',
          completedSteps: ['ORDER_PLACED'],
        },
        include: {
          sale: {
            include: {
              client: true,
            },
          },
        },
      })
      workflows.push(workflow)
    }
  }

  // Récupérer ou créer des templates de workflow avec des règles de notification
  let directTemplate = await prisma.workflowTemplate.findFirst({
    where: { saleType: SaleType.DIRECTE, isDefault: true },
    include: {
      steps: {
        take: 1,
      },
    },
  })

  if (!directTemplate || directTemplate.steps.length === 0) {
    // Créer un template simple si aucun n'existe
    directTemplate = await prisma.workflowTemplate.create({
      data: {
        name: 'Workflow Directe (Seed)',
        description: 'Template de test pour notifications',
        saleType: SaleType.DIRECTE,
        isDefault: false,
        isActive: true,
      },
      include: {
        steps: true,
      },
    })

    const step = await prisma.workflowTemplateStep.create({
      data: {
        templateId: directTemplate.id,
        stepKey: 'ORDER_PLACED',
        label: 'Commande passée',
        description: 'La commande a été passée',
        order: 1,
        required: true,
        optional: false,
      },
    })

    directTemplate = {
      ...directTemplate,
      steps: [step],
    }
  }

  const firstStep = directTemplate.steps[0]

  // Créer des règles de notification pour chaque type de trigger
  const notificationRules = []
  const triggers = [
    NotificationTrigger.STEP_STARTED,
    NotificationTrigger.STEP_COMPLETED,
    NotificationTrigger.STEP_OVERDUE,
    NotificationTrigger.STEP_BLOCKED,
  ]

  const triggerTemplates = {
    [NotificationTrigger.STEP_STARTED]: {
      subject: '🚀 Étape démarrée: {stepLabel} pour {saleNumber}',
      body: "L'étape {stepLabel} pour la vente {saleNumber} a été démarrée. Client: {clientName}",
    },
    [NotificationTrigger.STEP_COMPLETED]: {
      subject: '✅ Étape complétée: {stepLabel} pour {saleNumber}',
      body: "L'étape {stepLabel} pour la vente {saleNumber} a été complétée avec succès. Client: {clientName}",
    },
    [NotificationTrigger.STEP_OVERDUE]: {
      subject: '⚠️ Étape en retard: {stepLabel} pour {saleNumber}',
      body: "Attention! L'étape {stepLabel} pour la vente {saleNumber} est en retard. Client: {clientName}",
    },
    [NotificationTrigger.STEP_BLOCKED]: {
      subject: '🛑 Étape bloquée: {stepLabel} pour {saleNumber}',
      body: "L'étape {stepLabel} pour la vente {saleNumber} est bloquée et nécessite une action. Client: {clientName}",
    },
  }

  for (const trigger of triggers) {
    let rule = await prisma.notificationRule.findFirst({
      where: { stepId: firstStep.id, trigger },
    })

    if (!rule) {
      rule = await prisma.notificationRule.create({
        data: {
          stepId: firstStep.id,
          trigger,
          channels: JSON.parse(JSON.stringify(['IN_APP', 'EMAIL'])),
          template: JSON.parse(JSON.stringify(triggerTemplates[trigger])),
          isActive: true,
        },
      })

      // Créer des destinataires pour la règle
      await prisma.notificationRecipient.createMany({
        data: [
          {
            ruleId: rule.id,
            type: 'ADMIN_TEAM' as const,
          },
          {
            ruleId: rule.id,
            type: 'USER' as const,
            userId: admin.id,
          },
        ],
      })
    }
    notificationRules.push(rule)
  }

  // Créer des logs de notification variés pour chaque workflow
  const notificationLogs = []
  for (let i = 0; i < workflows.length; i++) {
    const workflow = workflows[i]
    const daysAgo = i + 1

    // Créer des notifications avec différents triggers, statuts et états de lecture
    const notificationConfigs = [
      { trigger: NotificationTrigger.STEP_STARTED, status: 'SENT' as NotificationStatus, isRead: false },
      { trigger: NotificationTrigger.STEP_COMPLETED, status: 'SENT' as NotificationStatus, isRead: false },
      { trigger: NotificationTrigger.STEP_COMPLETED, status: 'SENT' as NotificationStatus, isRead: true },
      { trigger: NotificationTrigger.STEP_OVERDUE, status: 'SENT' as NotificationStatus, isRead: false },
      { trigger: NotificationTrigger.STEP_BLOCKED, status: 'SENT' as NotificationStatus, isRead: false },
      { trigger: NotificationTrigger.STEP_STARTED, status: 'PENDING' as NotificationStatus, isRead: false },
      { trigger: NotificationTrigger.STEP_COMPLETED, status: 'SENT' as NotificationStatus, isRead: true },
    ]

    for (let j = 0; j < notificationConfigs.length; j++) {
      const config = notificationConfigs[j]
      const createdAt = new Date(Date.now() - (daysAgo * 24 + j * 2) * 60 * 60 * 1000)
      const sentAt = config.status === 'SENT' ? createdAt : null
      const readAt = config.isRead ? new Date(createdAt.getTime() + 30 * 60 * 1000) : null // Lu 30 min après création

      // Trouver la règle correspondante au trigger
      const rule = notificationRules.find((r) => r.trigger === config.trigger) || notificationRules[0]

      const stepLabels = {
        [NotificationTrigger.STEP_STARTED]: 'Commande passée',
        [NotificationTrigger.STEP_COMPLETED]: 'Paiement reçu',
        [NotificationTrigger.STEP_OVERDUE]: 'Inspection en retard',
        [NotificationTrigger.STEP_BLOCKED]: 'Document manquant',
      }

      const log = await prisma.notificationLog.create({
        data: {
          workflowId: workflow.id,
          ruleId: rule.id,
          trigger: config.trigger,
          channels: JSON.parse(JSON.stringify(['IN_APP', 'EMAIL'])),
          recipients: JSON.parse(
            JSON.stringify([
              { type: 'ADMIN_TEAM', userId: null, roleKey: null, email: null },
              { type: 'USER', userId: admin.id, roleKey: null, email: null },
            ])
          ),
          status: config.status,
          sentAt,
          readAt,
          metadata: JSON.parse(
            JSON.stringify({
              stepKey: 'ORDER_PLACED',
              stepLabel: stepLabels[config.trigger] || 'Étape',
              saleNumber: workflow.sale.saleNumber,
              clientName: workflow.sale.client?.name || workflow.sale.client?.email || 'Client Test',
            })
          ),
          createdAt,
        },
      })
      notificationLogs.push(log)
    }
  }

  console.log(`✅ Created ${notificationLogs.length} notification logs with different triggers and states`)

  console.log('✨ Seed completed successfully!')
  console.log('\n📝 Test credentials:')
  console.log('   Admin: admin@tradingcampany.com / password123')
  console.log('   Agent: agent@tradingcampany.com / password123')
  console.log('   Client: client@example.com / password123')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

