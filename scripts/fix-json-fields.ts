/**
 * Script pour corriger les champs JSON invalides dans la base de données
 * Convertit les strings en objets JSON multilingues valides
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function fixVehicleJsonFields() {
  console.log('🔄 Correction des champs JSON des véhicules...')
  
  // Récupérer tous les véhicules
  const vehicles = await prisma.$queryRaw<any[]>`
    SELECT id, description, descriptionIA 
    FROM vehicles
  `

  console.log(`   Trouvé ${vehicles.length} véhicules à vérifier`)

  for (const vehicle of vehicles) {
    const updates: any = {}
    let needsUpdate = false

    // Vérifier et corriger description
    if (vehicle.description) {
      try {
        // Essayer de parser comme JSON
        if (typeof vehicle.description === 'string') {
          JSON.parse(vehicle.description)
        }
      } catch {
        // Si ce n'est pas du JSON valide, convertir en objet multilingue
        console.log(`   ⚠️  Véhicule ${vehicle.id}: description invalide, conversion...`)
        const textValue = typeof vehicle.description === 'string' 
          ? vehicle.description 
          : String(vehicle.description)
        updates.description = { fr: textValue, en: '', ar: '' }
        needsUpdate = true
      }
    }

    // Vérifier et corriger descriptionIA
    if (vehicle.descriptionIA) {
      try {
        // Essayer de parser comme JSON
        if (typeof vehicle.descriptionIA === 'string') {
          JSON.parse(vehicle.descriptionIA)
        }
      } catch {
        // Si ce n'est pas du JSON valide, convertir en objet multilingue
        console.log(`   ⚠️  Véhicule ${vehicle.id}: descriptionIA invalide, conversion...`)
        const textValue = typeof vehicle.descriptionIA === 'string'
          ? vehicle.descriptionIA
          : String(vehicle.descriptionIA)
        updates.descriptionIA = { fr: textValue, en: '', ar: '' }
        needsUpdate = true
      }
    }

    // Mettre à jour si nécessaire
    if (needsUpdate) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: updates,
      })
      console.log(`   ✅ Véhicule ${vehicle.id} corrigé`)
    }
  }

  console.log(`✅ Correction des véhicules terminée`)
}

async function main() {
  try {
    console.log('🚀 Début de la correction des champs JSON...\n')

    await fixVehicleJsonFields()

    console.log('\n✅ Correction terminée avec succès!')
  } catch (error) {
    console.error('❌ Erreur lors de la correction:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()






