import Link from "next/link"
import { BusinessUnit } from "@prisma/client"
import { getArticles } from "@/app/actions/article"
import { Plus } from "lucide-react"
import { ArticlesFilters } from "./_components/ArticlesFilters"

export const dynamic = 'force-dynamic'

export default async function TradingArticlesAdminPage() {
  const articles = await getArticles({ businessUnit: BusinessUnit.TRADING, limit: 50 })

  // Convert Date objects to ISO strings for the component
  const articlesWithStringDates = articles.map((article) => ({
    ...article,
    publishedAt: article.publishedAt ? article.publishedAt.toISOString() : null,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Articles (CMS)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des articles et actualités
          </p>
        </div>
        <Link href="/admin/trading/articles/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouvel article
          </button>
        </Link>
      </div>

      <ArticlesFilters articles={articlesWithStringDates} />
    </div>
  )
}



