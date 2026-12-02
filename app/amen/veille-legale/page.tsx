import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Calendar, Eye, ArrowRight, Search, FileText, TrendingUp, Shield } from "lucide-react"
import { ArticleCover } from "@/components/article-cover"
import { buildUniqueCoverMap, coverItemsFromArticles } from "@/lib/article-cover"
import { Button } from "@/components/ui/button"
import { getLocalizedText } from "@/lib/i18n"
import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { TRITONIS_CATALOGUE_URL } from "@/lib/amen-sourcing"

export const dynamic = 'force-dynamic'

const categoryColors: Record<string, string> = {
  REGLEMENTATION: "bg-amen-primary/10 text-amen-primary border-amen-primary/30",
  FISCAL: "bg-amen-accent/10 text-amen-accent border-amen-accent/30",
  OPPORTUNITES: "bg-amen-primary-soft/10 text-amen-primary-soft border-amen-primary-soft/30",
  CONSEILS: "bg-amen-accent-light/10 text-amen-accent-light border-amen-accent-light/30",
}

interface VeilleLegalePageProps {
  searchParams: Promise<{
    search?: string
  }>
}

export default async function VeilleLegalePage({ searchParams }: VeilleLegalePageProps) {
  const params = await searchParams
  
  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const t = await getTranslations({ locale, namespace: 'amen.veille' })
  const vehiclesUrl = TRITONIS_CATALOGUE_URL
  let articles: any[] = []
  let popularArticles: any[] = []
  let catalogRows: any[] = []
  
  try {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      // Build where clause
      const where: any = {
        status: 'PUBLISHED',
        businessUnit: 'AMEN',
      }

      // Search filter
      if (params.search) {
        where.OR = [
          { title: { path: '$.fr', string_contains: params.search } },
          { excerpt: { path: '$.fr', string_contains: params.search } },
          { content: { path: '$.fr', string_contains: params.search } },
        ]
      }

      // Always sort by newest
      const orderBy = {
        publishedAt: 'desc' as const
      }

      articles = await prisma.article.findMany({
        where,
        orderBy,
        take: 20,
      })

      // Get popular articles (top 3 by views)
      popularArticles = await prisma.article.findMany({
        where: {
          status: 'PUBLISHED',
          businessUnit: 'AMEN',
          views: { gt: 0 },
        },
        orderBy: {
          views: 'desc',
        },
        take: 3,
      })
      catalogRows = await prisma.article.findMany({
        where: { status: 'PUBLISHED', businessUnit: 'AMEN' },
        select: { slug: true, title: true, excerpt: true, category: true },
      })
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Error fetching articles:', error)
    }
    articles = []
    popularArticles = []
  }

  const coverMap = buildUniqueCoverMap(
    coverItemsFromArticles(catalogRows.length ? catalogRows : [...articles, ...popularArticles], locale)
  )

  return (
    <main className="min-h-screen pt-24">
      {/* Hero Section */}
      <section className="relative py-16 md:py-24 px-4 bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light text-white overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')]"></div>
        <div className="mx-auto max-w-7xl relative z-10">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/20 rounded-full mb-6 backdrop-blur-sm">
              <FileText className="h-5 w-5 text-white" />
              <span className="text-sm font-semibold text-white uppercase tracking-wide">
                {t('hero.badge')}
              </span>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold mb-6 font-serif leading-tight">
              {t('hero.title')}
            </h1>
            <p className="text-xl md:text-2xl mb-8 text-white/90 leading-relaxed">
              {t('hero.subtitle')}
            </p>
          </div>
        </div>
      </section>

      {t.has("disclaimer.text") && (
        <section className="bg-amen-bg-soft px-4 py-8">
          <div className="mx-auto max-w-4xl rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-5 md:p-6">
            <div className="flex gap-4">
              <Shield className="mt-0.5 h-6 w-6 shrink-0 text-amen-primary" />
              <div>
                <h2 className="mb-1 font-serif text-base font-semibold text-amen-text-dark">
                  {t("disclaimer.title")}
                </h2>
                <p className="text-sm leading-relaxed text-amen-text-light">
                  {t("disclaimer.text")}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Articles Section */}
      <section className="py-20 px-4 bg-amen-bg">
        <div className="mx-auto max-w-7xl">
          {/* Search Bar */}
          <div className="mb-12">
            <form action="/amen/veille-legale" method="get" className="max-w-2xl mx-auto">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-amen-text-soft" />
                <input
                  type="text"
                  name="search"
                  placeholder={t('search.placeholder')}
                  defaultValue={params.search || ''}
                  className="w-full pl-12 pr-4 py-4 bg-amen-bg-card border border-amen-gray-dark rounded-xl focus:outline-none focus:ring-2 focus:ring-amen-primary focus:border-transparent text-amen-text-dark"
                />
                <Button
                  type="submit"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-amen-primary hover:bg-amen-primary-dark text-white"
                >
                  {t('search.button')}
                </Button>
              </div>
            </form>
          </div>

          {/* Popular Articles */}
          {popularArticles.length > 0 && (
            <div className="mb-16">
              <div className="flex items-center gap-2 mb-6">
                <TrendingUp className="h-6 w-6 text-amen-primary" />
                <h2 className="text-2xl font-bold text-amen-text-dark">
                  {t('popular.title')}
                </h2>
              </div>
              <div className="grid md:grid-cols-3 gap-6">
                {popularArticles.map((article) => {
                  const title = getLocalizedText(article.title, locale)
                  const excerpt = getLocalizedText(article.excerpt, locale)
                  const category = article.category || 'CONSEILS'
                  
                  return (
                    <Card key={article.id} className="bg-amen-bg-card border-amen-gray-dark hover:border-amen-primary transition-all duration-300 hover:shadow-xl overflow-hidden">
                      <div className="relative h-48 w-full overflow-hidden">
                        <ArticleCover
                          brand="amen"
                          title={title}
                          excerpt={excerpt}
                          category={category}
                          slug={article.slug}
                          locale={locale}
                          size="card"
                          assigned={coverMap[article.slug]}
                          className="absolute inset-0"
                        />
                      </div>
                      <CardHeader>
                        <div className="flex items-center justify-between mb-2">
                          <Badge className={categoryColors[category] || categoryColors.CONSEILS}>
                            {category}
                          </Badge>
                          <div className="flex items-center gap-1 text-amen-text-soft text-sm">
                            <Eye className="h-4 w-4" />
                            <span>{article.views || 0}</span>
                          </div>
                        </div>
                        <CardTitle className="text-xl text-amen-text-dark line-clamp-2">
                          {title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <CardDescription className="text-amen-text-light line-clamp-3 mb-4">
                          {excerpt}
                        </CardDescription>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-amen-text-soft text-sm">
                            <Calendar className="h-4 w-4" />
                            <span>
                              {article.publishedAt
                                ? new Date(article.publishedAt).toLocaleDateString(locale, {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                  })
                                : ''}
                            </span>
                          </div>
                          <Link href={`/amen/veille-legale/${article.slug}`}>
                            <Button variant="ghost" size="sm" className="text-amen-primary hover:text-amen-primary-dark">
                              {t('readMore')}
                              <ArrowRight className="ml-1 h-4 w-4" />
                            </Button>
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          )}

          {/* All Articles */}
          <div>
            <h2 className="text-3xl font-bold text-amen-text-dark mb-8">
              {t('articles.title')}
            </h2>
            {articles.length === 0 ? (
              <div className="text-center py-16">
                <FileText className="h-16 w-16 text-amen-text-soft mx-auto mb-4" />
                <p className="text-amen-text-light text-lg">
                  {t('articles.empty')}
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {articles.map((article) => {
                  const title = getLocalizedText(article.title, locale)
                  const excerpt = getLocalizedText(article.excerpt, locale)
                  const category = article.category || 'CONSEILS'
                  
                  return (
                    <Card key={article.id} className="bg-amen-bg-card border-amen-gray-dark hover:border-amen-primary transition-all duration-300 hover:shadow-xl flex flex-col overflow-hidden">
                      <div className="relative h-48 w-full overflow-hidden">
                        <ArticleCover
                          brand="amen"
                          title={title}
                          excerpt={excerpt}
                          category={category}
                          slug={article.slug}
                          locale={locale}
                          size="card"
                          assigned={coverMap[article.slug]}
                          className="absolute inset-0"
                        />
                      </div>
                      <CardHeader>
                        <div className="flex items-center justify-between mb-2">
                          <Badge className={categoryColors[category] || categoryColors.CONSEILS}>
                            {category}
                          </Badge>
                          <div className="flex items-center gap-1 text-amen-text-soft text-sm">
                            <Eye className="h-4 w-4" />
                            <span>{article.views || 0}</span>
                          </div>
                        </div>
                        <CardTitle className="text-xl text-amen-text-dark line-clamp-2">
                          {title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="flex-1 flex flex-col">
                        <CardDescription className="text-amen-text-light line-clamp-3 mb-4 flex-1">
                          {excerpt}
                        </CardDescription>
                        <div className="flex items-center justify-between pt-4 border-t border-amen-gray-dark">
                          <div className="flex items-center gap-2 text-amen-text-soft text-sm">
                            <Calendar className="h-4 w-4" />
                            <span>
                              {article.publishedAt
                                ? new Date(article.publishedAt).toLocaleDateString(locale, {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })
                                : ''}
                            </span>
                          </div>
                          <Link href={`/amen/veille-legale/${article.slug}`}>
                            <Button variant="ghost" size="sm" className="text-amen-primary hover:text-amen-primary-dark">
                              {t('readMore')}
                              <ArrowRight className="ml-1 h-4 w-4" />
                            </Button>
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {t.has("cta.title") && (
        <section className="bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-16 text-white">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="mb-4 font-serif text-3xl font-bold md:text-4xl">
              {t("cta.title")}
            </h2>
            <p className="mx-auto mb-8 max-w-2xl text-lg text-white/90">
              {t("cta.description")}
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href={vehiclesUrl}>
                <Button
                  size="lg"
                  className="h-auto bg-white px-8 py-5 text-base font-semibold text-amen-primary shadow-xl hover:bg-amen-bg-soft"
                >
                  {t("cta.vehicles")}
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
              <Link href="/amen/tarif">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-auto border-white/40 bg-transparent px-8 py-5 text-base font-semibold text-white hover:bg-white/10"
                >
                  {t("cta.tarif")}
                </Button>
              </Link>
              <Link href="/amen/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-auto border-white/40 bg-transparent px-8 py-5 text-base font-semibold text-white hover:bg-white/10"
                >
                  {t("cta.contact")}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

