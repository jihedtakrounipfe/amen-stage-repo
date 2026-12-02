import Link from "next/link"
import { BusinessUnit } from "@prisma/client"
import { getArticles } from "@/app/actions/article"
import { Plus } from "lucide-react"
import { ArticlesFilters } from "./_components/ArticlesFilters"

export const dynamic = 'force-dynamic'

export default async function AmenArticlesAdminPage() {
  const articles = await getArticles({ businessUnit: BusinessUnit.AMEN, limit: 50 })

  // Convert Date objects to ISO strings for the component
  const articlesWithStringDates = articles.map((article) => ({
    ...article,
    publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Veille Légale
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des articles de veille légale
          </p>
        </div>
        <Link href="/admin/amen/articles/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amen-primary via-amen-primary-dark to-amen-primary hover:from-amen-primary-dark hover:via-amen-primary hover:to-amen-primary-dark text-white text-sm font-medium rounded-lg shadow-lg shadow-amen-primary/25 hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouvel article
          </button>
        </Link>
      </div>

      <ArticlesFilters articles={articlesWithStringDates} />
    </div>
  )
}
