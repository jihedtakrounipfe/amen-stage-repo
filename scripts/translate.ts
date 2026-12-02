/**
 * Script de traduction automatique des messages JSON
 * Utilise Gemini API pour traduire les fichiers messages/fr/*.json vers en et ar
 * 
 * Usage: npm run translate
 */

import { GoogleGenerativeAI } from '@google/generative-ai'
import fs from 'fs/promises'
import path from 'path'

if (!process.env.GEMINI_API_KEY) {
  console.error('❌ Erreur: GEMINI_API_KEY n\'est pas définie dans les variables d\'environnement')
  console.error('   Veuillez définir GEMINI_API_KEY dans votre fichier .env')
  process.exit(1)
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

async function translateObject(
  obj: any,
  targetLang: string,
  sourceLang: string = 'fr'
): Promise<any> {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

  const prompt = `Traduis ce contenu JSON du ${sourceLang} vers ${targetLang}. 
Conserve la structure JSON exacte, traduis uniquement les valeurs (pas les clés).
Retourne UNIQUEMENT le JSON traduit, sans explication, sans markdown, sans code blocks.

Contenu à traduire:
${JSON.stringify(obj, null, 2)}`

  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()

    // Nettoyer la réponse (enlever markdown si présent)
    let cleaned = text.trim()
    cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    
    // Si la réponse commence par {, prendre à partir de là
    const jsonStart = cleaned.indexOf('{')
    if (jsonStart > 0) {
      cleaned = cleaned.substring(jsonStart)
    }

    return JSON.parse(cleaned)
  } catch (error) {
    console.error(`Erreur traduction vers ${targetLang}:`, error)
    if (error instanceof Error) {
      console.error('Message:', error.message)
    }
    return obj // Retourner l'original en cas d'erreur
  }
}

async function translateFile(sourceFile: string, targetLang: string) {
  const sourcePath = path.join(process.cwd(), 'messages', 'fr', sourceFile)
  const targetPath = path.join(process.cwd(), 'messages', targetLang, sourceFile)

  // Vérifier que le fichier source existe
  try {
    await fs.access(sourcePath)
  } catch {
    console.warn(`⚠️  Fichier source non trouvé: ${sourcePath}, ignoré`)
    return
  }

  // Lire le fichier source
  const sourceContent = await fs.readFile(sourcePath, 'utf-8')
  let sourceJson
  try {
    sourceJson = JSON.parse(sourceContent)
  } catch (error) {
    console.error(`❌ Erreur lors du parsing de ${sourcePath}:`, error)
    return
  }

  console.log(`\n📝 Traduction de ${sourceFile} vers ${targetLang}...`)

  // Traduire
  const translated = await translateObject(sourceJson, targetLang)

  // Créer le dossier cible si nécessaire
  await fs.mkdir(path.dirname(targetPath), { recursive: true })

  // Sauvegarder avec formatage
  await fs.writeFile(
    targetPath,
    JSON.stringify(translated, null, 2) + '\n',
    'utf-8'
  )

  console.log(`✅ ${targetPath} créé`)
}

async function main() {
  const files = ['common.json', 'trading.json', 'vehicles.json', 'amen.json']
  const languages = ['en', 'ar']

  console.log('🚀 Début de la traduction automatique...')
  console.log(`📁 Fichiers à traduire: ${files.join(', ')}`)
  console.log(`🌍 Langues cibles: ${languages.join(', ')}\n`)

  let successCount = 0
  let errorCount = 0

  for (const file of files) {
    for (const lang of languages) {
      try {
        await translateFile(file, lang)
        successCount++
        // Pause pour éviter les limites de rate (2 secondes entre chaque traduction)
        await new Promise((resolve) => setTimeout(resolve, 2000))
      } catch (error) {
        console.error(`❌ Erreur lors de la traduction de ${file} vers ${lang}:`, error)
        errorCount++
      }
    }
  }

  console.log(`\n✅ Traduction terminée!`)
  console.log(`   Succès: ${successCount}, Erreurs: ${errorCount}`)
}

main().catch((error) => {
  console.error('❌ Erreur:', error)
  process.exit(1)
})

