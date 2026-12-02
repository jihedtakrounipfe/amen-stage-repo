import { BusinessUnit } from "@prisma/client"
import { createArticle } from "@/app/actions/article"
import { redirect } from "next/navigation"
import { ArticleImageUpload } from "../_components/ArticleImageUpload"
import { SubmitButton } from "../../_components/SubmitButton"

export const dynamic = 'force-dynamic'

export default function AmenNewArticlePage() {
  async function create(formData: FormData) {
    "use server"
    const titleFr = String(formData.get("title_fr") || "").trim()
    const slug = String(formData.get("slug") || "").trim()
    const excerptFr = String(formData.get("excerpt_fr") || "").trim()
    const contentFr = String(formData.get("content_fr") || "").trim()
    const category = String(formData.get("category") || "NOUVEAUTES")
    const image = String(formData.get("image") || "").trim()
    const author = String(formData.get("author") || "").trim()
    const publishNow = String(formData.get("publishNow") || "") === "on"

    const res = await createArticle({
      businessUnit: BusinessUnit.AMEN,
      title: titleFr,
      slug,
      excerpt: excerptFr || undefined,
      content: contentFr,
      category,
      image: image || undefined,
      author: author || undefined,
      publishedAt: publishNow ? new Date() : undefined,
    })

    if (res.success) {
      redirect(`/admin/amen/articles/${(res as any).article.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
          Nouvel article
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          CrÃ©er un nouvel article de veille lÃ©gale
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Contenu (FR)</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Titre (FR) <span className="text-red-500">*</span>
                </label>
                <input
                  name="title_fr"
                  placeholder="Entrez le titre de l'article"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Slug <span className="text-red-500">*</span>
                </label>
                <input
                  name="slug"
                  placeholder="exemple-article-slug"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 text-sm font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  CatÃ©gorie
                </label>
                <select 
                  name="category" 
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                >
                  <option value="NOUVEAUTES">NOUVEAUTES</option>
                  <option value="CONSEILS_ACHAT">CONSEILS_ACHAT</option>
                  <option value="ACTUALITES_MARCHE">ACTUALITES_MARCHE</option>
                  <option value="GUIDES_PRATIQUES">GUIDES_PRATIQUES</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Auteur
                </label>
                <input 
                  name="author" 
                  placeholder="Nom de l'auteur"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Image
                </label>
                <ArticleImageUpload />
                <input type="hidden" name="image" id="articleImageUrl" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                RÃ©sumÃ© (FR)
              </label>
              <textarea
                name="excerpt_fr"
                placeholder="RÃ©sumÃ© court de l'article..."
                rows={3}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Contenu HTML (FR) <span className="text-red-500">*</span>
              </label>
              <textarea
                name="content_fr"
                placeholder="<p>Contenu HTML de l'article...</p>"
                rows={12}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 py-3 text-sm font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none resize-y"
                required
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Vous pouvez coller du HTML directement (comme dans les articles seed).
              </p>
            </div>

            <div className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600">
              <input 
                type="checkbox" 
                name="publishNow" 
                id="publishNow"
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-amen-primary dark:text-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:ring-offset-0 cursor-pointer bg-white dark:bg-slate-700 accent-amen-primary"
              />
              <label htmlFor="publishNow" className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                Publier immÃ©diatement aprÃ¨s crÃ©ation
              </label>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <SubmitButton label="CrÃ©er l'article" />
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}



