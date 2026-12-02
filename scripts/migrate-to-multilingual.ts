/**
 * Script de migration pour convertir les champs String en JSON multilingue
 * 
 * Ce script convertit :
 * - Vehicle.description et descriptionIA : String → { fr: "...", en: "", ar: "" }
 * - Article.title, excerpt, content : String → { fr: "...", en: "", ar: "" }
 * 
 * Usage: tsx scripts/migrate-to-multilingual.ts
 */

import { PrismaClient, Prisma } from '@prisma/client'
import { stringToMultilingualText } from '../lib/i18n'

const prisma = new PrismaClient()

async function migrateVehicles() {
  console.log('🔄 Migration des véhicules...')
  
  const vehicles = await prisma.vehicle.findMany({
    where: {
      OR: [
        { description: { not: Prisma.DbNull } },
        { descriptionIA: { not: Prisma.DbNull } },
      ],
    },
  })

  console.log(`   Trouvé ${vehicles.length} véhicules à migrer`)

  for (const vehicle of vehicles) {
    const updates: any = {}

    // Migrer description si c'est une string
    if (vehicle.description && typeof vehicle.description === 'string') {
      updates.description = stringToMultilingualText(vehicle.description)
    }

    // Migrer descriptionIA si c'est une string
    if (vehicle.descriptionIA && typeof vehicle.descriptionIA === 'string') {
      updates.descriptionIA = stringToMultilingualText(vehicle.descriptionIA)
    }

    if (Object.keys(updates).length > 0) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: updates,
      })
      console.log(`   ✅ Migré véhicule ${vehicle.id}`)
    }
  }

  console.log(`✅ Migration des véhicules terminée`)
}

async function migrateArticles() {
  console.log('🔄 Migration des articles...')
  
  const articles = await prisma.article.findMany()

  console.log(`   Trouvé ${articles.length} articles à migrer`)

  for (const article of articles) {
    const updates: any = {}

    // Migrer title si c'est une string
    if (article.title && typeof article.title === 'string') {
      updates.title = stringToMultilingualText(article.title)
    }

    // Migrer excerpt si c'est une string
    if (article.excerpt && typeof article.excerpt === 'string') {
      updates.excerpt = stringToMultilingualText(article.excerpt)
    }

    // Migrer content si c'est une string
    if (article.content && typeof article.content === 'string') {
      updates.content = stringToMultilingualText(article.content)
    }

    if (Object.keys(updates).length > 0) {
      await prisma.article.update({
        where: { id: article.id },
        data: updates,
      })
      console.log(`   ✅ Migré article ${article.id}`)
    }
  }

  console.log(`✅ Migration des articles terminée`)
}

async function main() {
  try {
    console.log('🚀 Début de la migration vers le format multilingue...\n')

    await migrateVehicles()
    console.log('')
    await migrateArticles()

    console.log('\n✅ Migration terminée avec succès!')
  } catch (error) {
    console.error('❌ Erreur lors de la migration:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()

