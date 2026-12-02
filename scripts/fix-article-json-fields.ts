import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function stringToMultilingualText(text: string, maxLength: number = 200) {
  // Truncate text if too long
  const truncatedText = text.length > maxLength ? text.substring(0, maxLength) + '...' : text
  
  return JSON.stringify({
    fr: truncatedText,
    en: truncatedText,
    ar: truncatedText
  })
}

async function fixArticleJsonFields() {
  console.log('🔄 Correction des champs JSON des articles...')

  // Use raw query to bypass JSON parsing
  const articles: any[] = await prisma.$queryRaw`
    SELECT id, title, excerpt, content 
    FROM articles
  `

  console.log(`   Trouvé ${articles.length} articles à vérifier`)

  for (const article of articles) {
    const updates: string[] = []
    const params: any[] = []

    // Fix title if it's not valid JSON
    if (article.title) {
      try {
        JSON.parse(article.title)
      } catch {
        console.log(`   ⚠️  Article ${article.id}: title invalide, conversion...`)
        const jsonTitle = stringToMultilingualText(article.title, 50)
        updates.push('title = ?')
        params.push(jsonTitle)
      }
    }

    // Fix excerpt if it's not valid JSON
    if (article.excerpt) {
      try {
        JSON.parse(article.excerpt)
      } catch {
        console.log(`   ⚠️  Article ${article.id}: excerpt invalide, conversion...`)
        const jsonExcerpt = stringToMultilingualText(article.excerpt, 300)
        updates.push('excerpt = ?')
        params.push(jsonExcerpt)
      }
    }

    // Fix content if it's not valid JSON
    if (article.content) {
      try {
        JSON.parse(article.content)
      } catch {
        console.log(`   ⚠️  Article ${article.id}: content invalide, conversion...`)
        const jsonContent = stringToMultilingualText(article.content, 1000)
        updates.push('content = ?')
        params.push(jsonContent)
      }
    }

    if (updates.length > 0) {
      const query = `UPDATE articles SET ${updates.join(', ')} WHERE id = ?`
      params.push(article.id)
      
      await prisma.$executeRawUnsafe(query, ...params)
      console.log(`   ✅ Article ${article.id} corrigé`)
    }
  }
  console.log(`✅ Correction des articles terminée`)
}

async function main() {
  try {
    console.log('🚀 Début de la correction des champs JSON des articles...\n')
    await fixArticleJsonFields()
    console.log('\n✅ Correction terminée avec succès!')
  } catch (error) {
    console.error('❌ Erreur lors de la correction:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()

