/**
 * Script pour vérifier que toutes les clés de traduction sont présentes dans toutes les langues
 */

import * as fs from 'fs'
import * as path from 'path'

const locales = ['fr', 'en', 'ar']
const files = ['common.json', 'trading.json', 'vehicles.json', 'amen.json']

interface TranslationObject {
  [key: string]: string | TranslationObject
}

function getAllKeys(obj: TranslationObject, prefix = ''): string[] {
  let keys: string[] = []
  
  for (const key in obj) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    
    if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
      keys = keys.concat(getAllKeys(obj[key] as TranslationObject, fullKey))
    } else {
      keys.push(fullKey)
    }
  }
  
  return keys
}

function checkTranslations() {
  console.log('🔍 Vérification des traductions...\n')
  
  let hasErrors = false
  
  for (const file of files) {
    console.log(`📄 Fichier: ${file}`)
    
    // Charger toutes les versions du fichier
    const translations: { [locale: string]: TranslationObject } = {}
    const allKeys: { [locale: string]: string[] } = {}
    
    for (const locale of locales) {
      const filePath = path.join(process.cwd(), 'messages', locale, file)
      
      try {
        const content = fs.readFileSync(filePath, 'utf-8')
        translations[locale] = JSON.parse(content)
        allKeys[locale] = getAllKeys(translations[locale])
      } catch (error) {
        console.error(`   ❌ Erreur lors de la lecture de ${locale}/${file}:`, error)
        hasErrors = true
        continue
      }
    }
    
    // Comparer les clés
    const frKeys = allKeys['fr'] || []
    
    for (const locale of locales) {
      if (locale === 'fr') continue
      
      const localeKeys = allKeys[locale] || []
      const missingKeys = frKeys.filter(key => !localeKeys.includes(key))
      const extraKeys = localeKeys.filter(key => !frKeys.includes(key))
      
      if (missingKeys.length > 0) {
        console.log(`   ⚠️  ${locale.toUpperCase()}: ${missingKeys.length} clés manquantes:`)
        missingKeys.forEach(key => console.log(`      - ${key}`))
        hasErrors = true
      }
      
      if (extraKeys.length > 0) {
        console.log(`   ℹ️  ${locale.toUpperCase()}: ${extraKeys.length} clés supplémentaires:`)
        extraKeys.forEach(key => console.log(`      - ${key}`))
      }
      
      if (missingKeys.length === 0 && extraKeys.length === 0) {
        console.log(`   ✅ ${locale.toUpperCase()}: Toutes les clés présentes (${localeKeys.length} clés)`)
      }
    }
    
    console.log('')
  }
  
  if (hasErrors) {
    console.log('❌ Des traductions sont manquantes!\n')
    process.exit(1)
  } else {
    console.log('✅ Toutes les traductions sont complètes!\n')
  }
}

checkTranslations()






