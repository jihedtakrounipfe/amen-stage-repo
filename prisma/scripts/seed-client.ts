import { PrismaClient, UserRole, BusinessUnit } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

interface ClientData {
  email: string
  password: string
  name: string
  phone?: string
  whatsapp?: string
  address?: string
  city?: string
  country?: string
}

async function createClient(clientData: ClientData) {
  const { email, password, name, phone, whatsapp, address, city, country } = clientData

  // Vérifier si le client existe déjà
  const existingClient = await prisma.user.findUnique({
    where: { email },
  })

  if (existingClient) {
    console.log(`✓ Client ${email} existe déjà`)
    
    // Mettre à jour le mot de passe et les données
    const hashedPassword = await bcrypt.hash(password, 10)
    await prisma.user.update({
      where: { email },
      data: {
        password: hashedPassword,
        name,
        role: UserRole.CLIENT,
        clientData: {
          phone: phone || undefined,
          whatsapp: whatsapp || undefined,
          address: address || undefined,
          city: city || undefined,
          country: country || undefined,
        },
      },
    })
    console.log(`✅ Données mises à jour pour ${email}`)
    return existingClient
  }

  // Hasher le mot de passe
  const hashedPassword = await bcrypt.hash(password, 10)

  // Créer le client
  const client = await prisma.user.create({
    data: {
      email,
      name,
      password: hashedPassword,
      role: UserRole.CLIENT,
      clientData: {
        phone: phone || undefined,
        whatsapp: whatsapp || undefined,
        address: address || undefined,
        city: city || undefined,
        country: country || undefined,
      },
    },
  })

  console.log(`✅ Client créé: ${email}`)
  return client
}

async function main() {
  console.log("🌱 Création de comptes clients de test...\n")

  const clients: ClientData[] = [
    {
      email: "client@example.com",
      password: "client123",
      name: "Client Test",
      phone: "+216 12 345 678",
      whatsapp: "+216 12 345 678",
      address: "123 Rue Example",
      city: "Tunis",
      country: "Tunisie",
    },
    {
      email: "client.amen@example.com",
      password: "amen123",
      name: "Client Amen",
      phone: "+216 98 765 432",
      whatsapp: "+216 98 765 432",
      address: "456 Avenue Amen",
      city: "Sfax",
      country: "Tunisie",
    },
  ]

  const createdClients = []

  for (const clientData of clients) {
    const client = await createClient(clientData)
    createdClients.push({ ...clientData, id: client.id })
  }

  console.log(`\n✨ Terminé!`)
  console.log(`\n📊 Résumé des comptes créés:`)
  createdClients.forEach((client) => {
    console.log(`\n   📧 ${client.email}`)
    console.log(`      - Nom: ${client.name}`)
    console.log(`      - Mot de passe: ${client.password}`)
    console.log(`      - ID: ${client.id}`)
  })
  console.log(`\n💡 Vous pouvez maintenant vous connecter avec ces identifiants`)
  console.log(`   Page de connexion: /amen/login`)
}

main()
  .catch((e) => {
    console.error("❌ Erreur:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
