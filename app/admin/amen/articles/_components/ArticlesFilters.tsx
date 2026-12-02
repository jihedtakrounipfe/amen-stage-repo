"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { Search, Filter, X, Newspaper, Edit2 } from "lucide-react"
import { ArticleActions } from "./ArticleActions"

interface Article {
  id: string
  slug: string
  status: string
  category: string
  publishedAt: string | null
  title?: any // JSON multilingue
}

interface ArticlesFiltersProps {
  articles: Article[]
}

export function ArticlesFilters({ articles }: ArticlesFiltersProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedStatus, setSelectedStatus] = useState<string>("all")
  const [showFilters, setShowFilters] = useState(false)

  // Extraire le titre franÃ§ais pour la recherche
  const getTitle = (article: Article): string => {
    if (!article.title) return ""
    try {
      const titleObj = typeof article.title === "string" ? JSON.parse(article.title) : article.title
      return titleObj?.fr || titleObj?.en || titleObj?.ar || ""
    } catch {
      return ""
    }
  }

  const filteredArticles = useMemo(() => {
    return articles.filter((article) => {
      // Recherche par slug ou titre
      if (searchQuery) {
        const title = getTitle(article).toLowerCase()
        const slug = article.slug.toLowerCase()
        const query = searchQuery.toLowerCase()
        if (!slug.includes(query) && !title.includes(query)) {
          return false
        }
      }

      // Filtre par catÃ©gorie
      if (selectedCategory !== "all" && article.category !== selectedCategory) {
        return false
      }

      // Filtre par statut
      if (selectedStatus !== "all" && article.status !== selectedStatus) {
        return false
      }

      return true
    })
  }, [articles, searchQuery, selectedCategory, selectedStatus])

  const categories = Array.from(new Set(articles.map((a) => a.category))).sort()
  const statuses = Array.from(new Set(articles.map((a) => a.status))).sort()

  const hasActiveFilters = selectedCategory !== "all" || selectedStatus !== "all" || searchQuery

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtres */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Champ de recherche */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Rechercher par slug ou titre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        {/* Bouton filtres */}
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border transition-all ${
            showFilters || hasActiveFilters
              ? "border-[rgba(46,58,95,0.4)] dark:border-[rgba(62,78,111,0.5)] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] text-amen-primary-dark dark:text-amen-primary-light"
              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600"
          }`}
        >
          <Filter className="h-4 w-4" />
          <span className="text-sm font-medium">Filtres</span>
          {hasActiveFilters && (
            <span className="ml-1 px-1.5 py-0.5 text-xs font-semibold bg-amen-primary dark:bg-amen-primary-light text-white rounded-full">
              {[selectedCategory !== "all" && 1, selectedStatus !== "all" && 1].filter(Boolean).length}
            </span>
          )}
        </button>

        {/* RÃ©initialiser les filtres */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("")
              setSelectedCategory("all")
              setSelectedStatus("all")
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 transition-all"
          >
            <X className="h-4 w-4" />
            <span className="text-sm font-medium">RÃ©initialiser</span>
          </button>
        )}
      </div>

      {/* Panneau de filtres */}
      {showFilters && (
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Filtre catÃ©gorie */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                CatÃ©gorie
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Toutes les catÃ©gories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre statut */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Statut
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les statuts</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* RÃ©sultats du filtrage */}
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {filteredArticles.length} article{filteredArticles.length > 1 ? "s" : ""} trouvÃ©
              {filteredArticles.length !== articles.length && ` sur ${articles.length}`}
            </p>
          </div>
        </div>
      )}

      {/* Tableau des articles */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
            <div className="p-1.5 bg-gradient-to-br from-amen-primary to-amen-primary-light dark:from-amen-primary-light dark:to-amen-primary rounded-lg">
              <Newspaper className="h-4 w-4 text-white" />
            </div>
            Liste des articles
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Slug</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Statut</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">CatÃ©gorie</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">PubliÃ©</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {filteredArticles.map((a) => (
                <tr 
                  key={a.id} 
                  className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group"
                >
                  <td className="py-4 px-6">
                    <code className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-700 px-2 py-1 rounded border border-slate-200 dark:border-slate-600">
                      {a.slug}
                    </code>
                  </td>
                  <td className="py-4 px-6">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      {a.status}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-700 dark:text-slate-200 font-medium">{a.category}</span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {a.publishedAt ? new Date(a.publishedAt).toLocaleDateString("fr-FR") : (
                        <span className="text-slate-400 dark:text-slate-500 italic">Non publiÃ©</span>
                      )}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <ArticleActions articleId={a.id} />
                  </td>
                </tr>
              ))}
              {!filteredArticles.length ? (
                <tr>
                  <td className="py-12 text-center text-slate-400 dark:text-slate-500" colSpan={5}>
                    <div className="flex flex-col items-center gap-2">
                      <Newspaper className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                      <p className="text-sm font-medium">Aucun article trouvÃ©</p>
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
