"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { createMultilingualText, MultilingualText } from "@/lib/i18n"
import { sanitizeArticleContent } from "@/lib/article-html"
import { BusinessUnit } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { checkMediaFile } from "@/lib/document-file-policy"

export async function createArticle(data: {
  title: string | MultilingualText
  slug: string
  excerpt?: string | MultilingualText
  content: string | MultilingualText
  image?: string
  category: string
  author?: string
  publishedAt?: Date
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(
      user.id,
      `${(data.businessUnit ?? BusinessUnit.TRADING).toLowerCase()}:cms:create`
    )

    // Convertir les strings en objets multilingues si nécessaire
    const title = typeof data.title === 'string' 
      ? createMultilingualText(data.title) 
      : data.title
    
    const excerpt = data.excerpt 
      ? (typeof data.excerpt === 'string' 
          ? createMultilingualText(data.excerpt) 
          : data.excerpt)
      : null
    
    const content = sanitizeArticleContent(data.content)

    const article = await prisma.article.create({
      data: {
        businessUnit: data.businessUnit ?? BusinessUnit.TRADING,
        title,
        slug: data.slug,
        excerpt: excerpt || undefined,
        content,
        image: data.image,
        category: data.category as any,
        author: data.author,
        publishedAt: data.publishedAt,
        status: data.publishedAt ? 'PUBLISHED' : 'DRAFT',
      },
    })

    revalidatePath('/trading/actualites')
    return { success: true, article }
  } catch (error: any) {
    console.error('Error creating article:', error)
    return { success: false, error: error.message }
  }
}

export async function updateArticle(id: string, data: {
  title?: string | MultilingualText
  slug?: string
  excerpt?: string | MultilingualText
  content?: string | MultilingualText
  image?: string
  category?: string
  author?: string
  publishedAt?: Date
  status?: string
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(
      user.id,
      `${(data.businessUnit ?? BusinessUnit.TRADING).toLowerCase()}:cms:update`
    )

    // Récupérer l'article existant pour vérifier l'ancienne image
    const existingArticle = await prisma.article.findUnique({ where: { id } })
    if (!existingArticle) {
      return { success: false, error: "Article introuvable" }
    }

    const updateData: any = {}
    if (data.businessUnit) updateData.businessUnit = data.businessUnit
    
    if (data.title) {
      updateData.title = typeof data.title === 'string'
        ? createMultilingualText(data.title)
        : data.title
    }
    
    if (data.slug) updateData.slug = data.slug
    
    if (data.excerpt !== undefined) {
      updateData.excerpt = typeof data.excerpt === 'string'
        ? createMultilingualText(data.excerpt)
        : data.excerpt
    }
    
    if (data.content) {
      updateData.content = sanitizeArticleContent(data.content)
    }
    
    if (data.image !== undefined) {
      updateData.image = data.image
      
      // Si on met à jour l'image et qu'il y avait une ancienne image dans le blob storage, la supprimer
      if (data.image && existingArticle.image && existingArticle.image !== data.image) {
        // Vérifier si l'ancienne image est dans le blob storage (commence par blob.vercel-storage.com)
        if (existingArticle.image.includes('blob.vercel-storage.com')) {
          try {
            await deleteFromBlob(existingArticle.image)
            console.log(`✓ Ancienne image supprimée du blob storage: ${existingArticle.image}`)
          } catch (deleteError: any) {
            console.warn(`⚠️  Erreur lors de la suppression de l'ancienne image:`, deleteError.message)
            // Ne pas bloquer la mise à jour si la suppression échoue
          }
        }
      }
      
      // Si on supprime l'image (data.image est vide/null) et qu'il y avait une image dans le blob, la supprimer
      if (!data.image && existingArticle.image && existingArticle.image.includes('blob.vercel-storage.com')) {
        try {
          await deleteFromBlob(existingArticle.image)
          console.log(`✓ Image supprimée du blob storage: ${existingArticle.image}`)
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
        }
      }
    }
    
    if (data.category) updateData.category = data.category as any
    if (data.author !== undefined) updateData.author = data.author
    if (data.publishedAt !== undefined) updateData.publishedAt = data.publishedAt
    if (data.status) updateData.status = data.status as any

    const article = await prisma.article.update({
      where: { id },
      data: updateData,
    })

    revalidatePath('/trading/actualites')
    revalidatePath(`/trading/actualites/${article.slug}`)
    return { success: true, article }
  } catch (error: any) {
    console.error('Error updating article:', error)
    return { success: false, error: error.message }
  }
}

export async function deleteArticle(id: string) {
  try {
    const user = await getSessionUser()
    // Find BU to enforce correct permission key
    const existing = await prisma.article.findUnique({ where: { id } })
    if (!existing) {
      return { success: false, error: "Article introuvable" }
    }
    
    const bu = (existing.businessUnit ?? BusinessUnit.TRADING).toLowerCase()
    await assertPermission(user.id, `${bu}:cms:delete`)

    // Supprimer l'image du blob storage si elle existe
    if (existing.image && existing.image.includes('blob.vercel-storage.com')) {
      try {
        await deleteFromBlob(existing.image)
        console.log(`✓ Image supprimée du blob storage: ${existing.image}`)
      } catch (deleteError: any) {
        console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
        // Ne pas bloquer la suppression de l'article si la suppression de l'image échoue
      }
    }

    await prisma.article.delete({
      where: { id },
    })

    revalidatePath('/trading/actualites')
    return { success: true }
  } catch (error: any) {
    console.error('Error deleting article:', error)
    return { success: false, error: error.message }
  }
}

export async function getArticleBySlug(slug: string) {
  try {
    const article = await prisma.article.findFirst({
      where: { slug, status: 'PUBLISHED', businessUnit: BusinessUnit.TRADING },
    })
    return article
  } catch (error) {
    console.error('Error fetching article:', error)
    return null
  }
}

export async function getArticles(filters?: {
  category?: string
  status?: string
  limit?: number
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(
      user.id,
      `${(filters?.businessUnit ?? BusinessUnit.TRADING).toLowerCase()}:cms:read`
    )

    const where: any = {
      businessUnit: filters?.businessUnit ?? BusinessUnit.TRADING,
    }
    if (filters?.category) where.category = filters.category
    if (filters?.status) where.status = filters.status

    const articles = await prisma.article.findMany({
      where,
      orderBy: { publishedAt: 'desc' },
      take: filters?.limit || 20,
    })
    return articles
  } catch (error) {
    console.error('Error fetching articles:', error)
    return []
  }
}

export async function uploadArticleImage(formData: FormData) {
  try {
    const user = await getSessionUser()
    const file = formData.get("file") as File
    const articleId = formData.get("articleId") as string | null

    if (!file) {
      return { success: false, error: "Aucun fichier fourni" }
    }

    // Validation du fichier
    const maxSize = 5 * 1024 * 1024 // 5 MB
    if (file.size > maxSize) {
      return { success: false, error: "Le fichier est trop volumineux (max 5 MB)" }
    }

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      return { success: false, error: "Type de fichier non autorisé. Formats acceptés : JPG, PNG, WEBP" }
    }
    const media = await checkMediaFile(file, "image", maxSize)
    if ("error" in media) {
      return { success: false, error: media.error }
    }

    // Déterminer le business unit
    let businessUnit: BusinessUnit = BusinessUnit.TRADING
    if (articleId) {
      const article = await prisma.article.findUnique({ where: { id: articleId } })
      if (article) {
        businessUnit = article.businessUnit
      }
    }

    await assertPermission(
      user.id,
      `${businessUnit.toLowerCase()}:cms:update`
    )

    // Si on met à jour un article existant, supprimer l'ancienne image
    if (articleId) {
      const existingArticle = await prisma.article.findUnique({ where: { id: articleId } })
      if (existingArticle?.image && existingArticle.image.includes('blob.vercel-storage.com')) {
        try {
          await deleteFromBlob(existingArticle.image)
          console.log(`✓ Ancienne image supprimée du blob storage: ${existingArticle.image}`)
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'ancienne image:`, deleteError.message)
          // Continuer même si la suppression échoue
        }
      }
    }

    // Générer un nom de fichier unique basé sur le timestamp et le nom original
    const timestamp = Date.now()
    const fileName = `article-${timestamp}.${media.extension}`    // Upload vers TRADING_ENT/articles/
    const blobPathPrefix = "TRADING_ENT/articles"
    const blob = await uploadToBlob(fileName, file, {
      access: "public",
      pathPrefix: blobPathPrefix,
      addRandomSuffix: true,
    })

    // Si on met à jour un article existant, mettre à jour l'URL de l'image
    if (articleId) {
      await prisma.article.update({
        where: { id: articleId },
        data: { image: blob.url },
      })
      revalidatePath('/trading/actualites')
      revalidatePath(`/admin/trading/articles/${articleId}`)
    }

    return { success: true, url: blob.url }
  } catch (error: any) {
    console.error('Error uploading article image:', error)
    return { success: false, error: error.message || "Erreur lors de l'upload de l'image" }
  }
}

export async function deleteArticleImage(articleId: string) {
  try {
    const user = await getSessionUser()
    const article = await prisma.article.findUnique({ where: { id: articleId } })
    
    if (!article) {
      return { success: false, error: "Article introuvable" }
    }

    await assertPermission(
      user.id,
      `${article.businessUnit.toLowerCase()}:cms:update`
    )

    // Supprimer l'image du blob storage si elle existe
    if (article.image && article.image.includes('blob.vercel-storage.com')) {
      try {
        await deleteFromBlob(article.image)
        console.log(`✓ Image supprimée du blob storage: ${article.image}`)
      } catch (deleteError: any) {
        console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
        return { success: false, error: deleteError.message || "Erreur lors de la suppression de l'image" }
      }
    }

    // Mettre à jour l'article pour supprimer l'URL de l'image
    await prisma.article.update({
      where: { id: articleId },
      data: { image: null },
    })

    revalidatePath('/trading/actualites')
    revalidatePath(`/admin/trading/articles/${articleId}`)
    return { success: true }
  } catch (error: any) {
    console.error('Error deleting article image:', error)
    return { success: false, error: error.message || "Erreur lors de la suppression de l'image" }
  }
}
