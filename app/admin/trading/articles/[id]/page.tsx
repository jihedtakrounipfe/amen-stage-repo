import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { deleteArticle, updateArticle } from "@/app/actions/article"
import { translateFrToEnAr } from "@/app/actions/ai-translate"
import { TranslateFieldButton } from "@/app/admin/_components/TranslateFieldButton"
import { TranslateAllButton } from "@/app/admin/_components/TranslateAllButton"
import { DeleteArticleDialog } from "@/app/admin/_components/DeleteArticleDialog"
import { Newspaper, Languages, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { ArticleImageUpload } from "../_components/ArticleImageUpload"
import { SubmitButton } from "../../_components/SubmitButton"

export default async function TradingArticleEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const article = await prisma.article.findUnique({ where: { id } })
  if (!article || article.businessUnit !== BusinessUnit.TRADING) notFound()

  const title = (article.title as any) || {}
  const excerpt = (article.excerpt as any) || {}
  const content = (article.content as any) || {}

  async function save(formData: FormData) {
    "use server"
    const title_fr = String(formData.get("title_fr") || "").trim()
    const title_en = String(formData.get("title_en") || "").trim()
    const title_ar = String(formData.get("title_ar") || "").trim()
    const excerpt_fr = String(formData.get("excerpt_fr") || "").trim()
    const excerpt_en = String(formData.get("excerpt_en") || "").trim()
    const excerpt_ar = String(formData.get("excerpt_ar") || "").trim()
    const content_fr = String(formData.get("content_fr") || "").trim()
    const content_en = String(formData.get("content_en") || "").trim()
    const content_ar = String(formData.get("content_ar") || "").trim()
    const slug = String(formData.get("slug") || "").trim()
    const category = String(formData.get("category") || article.category)
    const image = String(formData.get("image") || "").trim()
    const author = String(formData.get("author") || "").trim()
    const publishNow = String(formData.get("publishNow") || "") === "on"
    const status = publishNow ? "PUBLISHED" : String(formData.get("status") || article.status)

    // Construire l'objet de mise à jour avec seulement les champs modifiés
    const updateData: any = {
      businessUnit: BusinessUnit.TRADING,
    }

    // Comparer et mettre à jour slug
    if (slug !== article.slug) {
      updateData.slug = slug
    }

    // Comparer et mettre à jour category
    if (category !== article.category) {
      updateData.category = category
    }

    // Comparer et mettre à jour image
    // Note: L'image est principalement gérée via ArticleImageUpload qui met à jour directement l'article
    // On ne met à jour que si l'image a changé (pour permettre de mettre une URL externe si nécessaire)
    const currentImage = article.image || ""
    if (image !== currentImage) {
      updateData.image = image || undefined
      
      // Si on remplace une image blob par une autre image blob, la suppression est gérée par ArticleImageUpload
      // Si on remplace une image blob par une URL externe ou null, supprimer l'ancienne du blob
      if (currentImage && currentImage.includes('blob.vercel-storage.com') && (!image || !image.includes('blob.vercel-storage.com'))) {
        try {
          const { deleteFromBlob } = await import("@/lib/vercel-blob")
          await deleteFromBlob(currentImage)
          console.log(`✓ Ancienne image supprimée du blob storage: ${currentImage}`)
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'ancienne image:`, deleteError.message)
          // Ne pas bloquer la mise à jour si la suppression échoue
        }
      }
    }

    // Comparer et mettre à jour author
    const currentAuthor = article.author || ""
    if (author !== currentAuthor) {
      updateData.author = author || undefined
    }

    // Comparer et mettre à jour status
    if (status !== article.status) {
      updateData.status = status
    }

    // Mettre à jour publishedAt si "publier maintenant" est coché
    if (publishNow) {
      updateData.publishedAt = new Date()
    }

    // Comparer et mettre à jour title (multilingue)
    const currentTitle = title as any
    const newTitle = { fr: title_fr, en: title_en || title_fr, ar: title_ar || title_fr }
    if (
      newTitle.fr !== (currentTitle.fr || "") ||
      newTitle.en !== (currentTitle.en || currentTitle.fr || "") ||
      newTitle.ar !== (currentTitle.ar || currentTitle.fr || "")
    ) {
      updateData.title = newTitle as any
    }

    // Comparer et mettre à jour excerpt (multilingue)
    const currentExcerpt = excerpt as any
    const newExcerpt = excerpt_fr
      ? { fr: excerpt_fr, en: excerpt_en || excerpt_fr, ar: excerpt_ar || excerpt_fr }
      : null
    const currentExcerptFr = currentExcerpt?.fr || ""
    const currentExcerptEn = currentExcerpt?.en || currentExcerptFr
    const currentExcerptAr = currentExcerpt?.ar || currentExcerptFr

    if (excerpt_fr) {
      // Si on a un excerpt dans le formulaire
      if (
        newExcerpt.fr !== currentExcerptFr ||
        newExcerpt.en !== currentExcerptEn ||
        newExcerpt.ar !== currentExcerptAr
      ) {
        updateData.excerpt = newExcerpt as any
      }
    } else if (currentExcerptFr) {
      // Si on supprime l'excerpt (champ vide mais il y en avait un avant)
      updateData.excerpt = undefined
    }

    // Comparer et mettre à jour content (multilingue)
    const currentContent = content as any
    const newContent = { fr: content_fr, en: content_en || content_fr, ar: content_ar || content_fr }
    if (
      newContent.fr !== (currentContent.fr || "") ||
      newContent.en !== (currentContent.en || currentContent.fr || "") ||
      newContent.ar !== (currentContent.ar || currentContent.fr || "")
    ) {
      updateData.content = newContent as any
    }

    // Ne mettre à jour que si au moins un champ a changé
    if (Object.keys(updateData).length > 1) {
      // Plus que businessUnit seul
      await updateArticle(id, updateData)
    }
  }

  async function translateAll(formData: FormData) {
    "use server"
    try {
      const frTitle = String(formData.get("title_fr") || "").trim()
      const frExcerpt = String(formData.get("excerpt_fr") || "").trim()
      const frContent = String(formData.get("content_fr") || "").trim()

      const [tTitle, tExcerpt, tContent] = await Promise.all([
        translateFrToEnAr({ businessUnit: BusinessUnit.TRADING, module: "cms", frText: frTitle }),
        translateFrToEnAr({
          businessUnit: BusinessUnit.TRADING,
          module: "cms",
          frText: frExcerpt || frTitle,
        }),
        translateFrToEnAr({ businessUnit: BusinessUnit.TRADING, module: "cms", frText: frContent }),
      ])

      // Vérifier si les traductions ont réussi
      if (!tTitle.success || !tExcerpt.success || !tContent.success) {
        throw new Error("Une ou plusieurs traductions ont échoué. Veuillez vérifier votre clé API Gemini.")
      }

      // Save translated values
      await updateArticle(id, {
        businessUnit: BusinessUnit.TRADING,
        title: { fr: frTitle, en: tTitle.en, ar: tTitle.ar } as any,
        excerpt: frExcerpt ? ({ fr: frExcerpt, en: tExcerpt.en, ar: tExcerpt.ar } as any) : undefined,
        content: { fr: frContent, en: tContent.en, ar: tContent.ar } as any,
      })
    } catch (error: any) {
      console.error("Error in translateAll:", error)
      throw new Error(error?.message || "Erreur lors de la traduction. Veuillez réessayer.")
    }
  }

  // Fonctions de traduction individuelles
  async function translateTitle(formData: FormData) {
    "use server"
    try {
      const frTitle = String(formData.get("title_fr") || "").trim()
      if (!frTitle) return

      const tTitle = await translateFrToEnAr({ businessUnit: BusinessUnit.TRADING, module: "cms", frText: frTitle })
      
      if (!tTitle.success) {
        throw new Error("Erreur lors de la traduction du titre.")
      }

      // Récupérer les valeurs actuelles
      const currentTitle = title as any
      await updateArticle(id, {
        businessUnit: BusinessUnit.TRADING,
        title: { fr: frTitle, en: tTitle.en, ar: tTitle.ar } as any,
      })
    } catch (error: any) {
      console.error("Error in translateTitle:", error)
      throw new Error(error?.message || "Erreur lors de la traduction du titre.")
    }
  }

  async function translateExcerpt(formData: FormData) {
    "use server"
    try {
      const frExcerpt = String(formData.get("excerpt_fr") || "").trim()
      if (!frExcerpt) return

      const tExcerpt = await translateFrToEnAr({ businessUnit: BusinessUnit.TRADING, module: "cms", frText: frExcerpt })
      
      if (!tExcerpt.success) {
        throw new Error("Erreur lors de la traduction du résumé.")
      }

      await updateArticle(id, {
        businessUnit: BusinessUnit.TRADING,
        excerpt: { fr: frExcerpt, en: tExcerpt.en, ar: tExcerpt.ar } as any,
      })
    } catch (error: any) {
      console.error("Error in translateExcerpt:", error)
      throw new Error(error?.message || "Erreur lors de la traduction du résumé.")
    }
  }

  async function translateContent(formData: FormData) {
    "use server"
    try {
      const frContent = String(formData.get("content_fr") || "").trim()
      if (!frContent) return

      const tContent = await translateFrToEnAr({ businessUnit: BusinessUnit.TRADING, module: "cms", frText: frContent })
      
      if (!tContent.success) {
        throw new Error("Erreur lors de la traduction du contenu.")
      }

      await updateArticle(id, {
        businessUnit: BusinessUnit.TRADING,
        content: { fr: frContent, en: tContent.en, ar: tContent.ar } as any,
      })
    } catch (error: any) {
      console.error("Error in translateContent:", error)
      throw new Error(error?.message || "Erreur lors de la traduction du contenu.")
    }
  }

  async function remove() {
    "use server"
    await deleteArticle(id)
    redirect("/admin/trading/articles")
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/trading/articles">
            <button
              type="button"
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#2E3A5F] dark:hover:text-[#5A6A8F] hover:bg-[rgba(46,58,95,0.1)] dark:hover:bg-[rgba(62,78,111,0.2)] rounded-lg transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Retour</span>
            </button>
          </Link>
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-700"></div>
          <div className="flex items-center gap-2">
            <Newspaper className="h-5 w-5 text-[#3E4E6F] dark:text-[#5A6A8F]" />
            <div>
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Éditer l&apos;article</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Slug: {article.slug}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DeleteArticleDialog
            deleteAction={remove}
            articleTitle={title.fr || title.en || article.slug}
          />
        </div>
      </div>

      <form id="main-form" action={save} className="space-y-6">
        {/* Meta Information Card */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations générales</h2>
          </div>
          <div className="p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Slug</label>
                <input
                  name="slug"
                  defaultValue={article.slug}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 text-sm font-mono text-slate-700 dark:text-slate-300 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Catégorie</label>
                <select
                  name="category"
                  defaultValue={article.category as any}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                >
                  <option value="NOUVEAUTES">NOUVEAUTES</option>
                  <option value="CONSEILS_ACHAT">CONSEILS_ACHAT</option>
                  <option value="ACTUALITES_MARCHE">ACTUALITES_MARCHE</option>
                  <option value="GUIDES_PRATIQUES">GUIDES_PRATIQUES</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Auteur</label>
                <input
                  name="author"
                  defaultValue={article.author ?? ""}
                  placeholder="Nom de l'auteur"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Statut</label>
                <select
                  name="status"
                  defaultValue={article.status as any}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                >
                  <option value="DRAFT">Brouillon</option>
                  <option value="PUBLISHED">Publié</option>
                  <option value="ARCHIVED">Archivé</option>
                </select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Image</label>
                <ArticleImageUpload articleId={id} currentImageUrl={article.image} />
                {/* L'image est gérée directement par ArticleImageUpload, pas besoin de champ dans le formulaire */}
              </div>
            </div>
          </div>
        </div>

        {/* Content Card */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Contenu multilingue</h2>
          </div>
          <div className="p-6 space-y-6">
            {/* Titles */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4 uppercase tracking-wide">Titres</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    Français
                  </label>
                  <div className="flex gap-2">
                    <input
                      name="title_fr"
                      id="title_fr"
                      defaultValue={title.fr || ""}
                      placeholder="Titre en français"
                      className="h-11 flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                    />
                    <TranslateFieldButton fieldName="title_fr" translateAction={translateTitle} fieldLabel="titre" />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                    English
                  </label>
                  <input
                    name="title_en"
                    defaultValue={title.en || ""}
                    placeholder="Title in English"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                    العربية
                  </label>
                  <input
                    name="title_ar"
                    defaultValue={title.ar || ""}
                    placeholder="العنوان بالعربية"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Excerpts */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4 uppercase tracking-wide">Résumés</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    Français
                  </label>
                  <div className="flex gap-2">
                    <textarea
                      name="excerpt_fr"
                      id="excerpt_fr"
                      defaultValue={excerpt.fr || ""}
                      placeholder="Résumé en français..."
                      rows={4}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                    />
                    <div className="flex items-start pt-2">
                      <TranslateFieldButton fieldName="excerpt_fr" translateAction={translateExcerpt} fieldLabel="résumé" />
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                    English
                  </label>
                  <textarea
                    name="excerpt_en"
                    defaultValue={excerpt.en || ""}
                    placeholder="Excerpt in English..."
                    rows={4}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                    العربية
                  </label>
                  <textarea
                    name="excerpt_ar"
                    defaultValue={excerpt.ar || ""}
                    placeholder="الملخص بالعربية..."
                    rows={4}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
              </div>
            </div>

            {/* Content */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4 uppercase tracking-wide">Contenu (HTML)</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    Français
                  </label>
                  <div className="flex gap-2">
                    <textarea
                      name="content_fr"
                      id="content_fr"
                      defaultValue={content.fr || ""}
                      placeholder="<p>Contenu HTML en français...</p>"
                      rows={12}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 py-3 text-xs font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none resize-y"
                    />
                    <div className="flex items-start pt-2">
                      <TranslateFieldButton fieldName="content_fr" translateAction={translateContent} fieldLabel="contenu" />
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                    English
                  </label>
                  <textarea
                    name="content_en"
                    defaultValue={content.en || ""}
                    placeholder="<p>HTML content in English...</p>"
                    rows={12}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 py-3 text-xs font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none resize-y"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                    العربية
                  </label>
                  <textarea
                    name="content_ar"
                    defaultValue={content.ar || ""}
                    placeholder="<p>المحتوى بالعربية...</p>"
                    rows={12}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 py-3 text-xs font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none resize-y"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600">
                <input 
                  type="checkbox" 
                  name="publishNow" 
                  id="publishNow"
                  defaultChecked={article.status === "PUBLISHED" || article.publishedAt !== null}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#3E4E6F] dark:text-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:ring-offset-0 cursor-pointer bg-white dark:bg-slate-700 accent-[#3E4E6F]"
                />
                <label htmlFor="publishNow" className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  Publier maintenant (met à jour la date de publication)
                </label>
              </div>
              <div className="flex gap-2">
                <TranslateAllButton translateAction={translateAll} />
                <SubmitButton />
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}


