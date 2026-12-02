import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Calendar, Eye, ArrowRight, Search, TrendingUp } from "lucide-react"
import { ArticleCover } from "@/components/article-cover"
import { buildUniqueCoverMap, coverItemsFromArticles } from "@/lib/article-cover"
import { Button } from "@/components/ui/button"
import { ActualitesFilters } from "@/components/trading/actualites-filters"
import { getLocalizedText } from "@/lib/i18n"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getCompanyName, replaceCompanyName } from "@/lib/brand"

export const dynamic = 'force-dynamic'

const companyName = getCompanyName("trading")

export const metadata = {
  title: `Actualités automobile - ${companyName}`,
  description: `Découvrez les dernières actualités, nouveautés véhicules, conseils d'achat et guides pratiques de ${companyName}`,
}


const categoryColors: Record<string, string> = {
  NOUVEAUTES: "badge-on-media",
  CONSEILS_ACHAT: "badge-on-media badge-on-media-crimson",
  ACTUALITES_MARCHE: "badge-on-media badge-on-media-ink",
  GUIDES_PRATIQUES: "badge-on-media badge-on-media-gold",
}

interface ActualitesPageProps {
  searchParams: Promise<{
    search?: string
  }>
}

export default async function ActualitesPage({ searchParams }: ActualitesPageProps) {
  const params = await searchParams
  
  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const t = await getTranslations({ locale, namespace: 'trading.news' })
  const tCommon = await getTranslations({ locale, namespace: 'common' })
  let articles: any[] = []
  let popularArticles: any[] = []
  let catalogRows: any[] = []
  
  try {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      // Build where clause
      const where: any = {
        status: 'PUBLISHED',
        businessUnit: 'TRADING',
      }

      // Search filter
      if (params.search) {
        where.OR = [
          // JSON fields: search on FR content (MySQL JSON path)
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
          businessUnit: 'TRADING',
          views: { gt: 0 },
        },
        orderBy: {
          views: 'desc',
        },
        take: 3,
      })
      catalogRows = await prisma.article.findMany({
        where: { status: 'PUBLISHED', businessUnit: 'TRADING' },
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

  // Get category counts
  let categoryCounts: Record<string, number> = {}
  try {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      const counts = await prisma.article.groupBy({
        by: ['category'],
        where: { status: 'PUBLISHED', businessUnit: 'TRADING' },
        _count: true,
      })
      categoryCounts = counts.reduce((acc, item) => {
        acc[item.category] = item._count
        return acc
      }, {} as Record<string, number>)
    }
  } catch (error) {
    // Silently fail
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg pt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 md:py-16">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-10 md:mb-12">
          <h1 className=" text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-gold-gradient mb-4 sm:mb-6 md:mb-8 font-serif text-shadow-gold-soft px-2">
            {t('title')}
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-trading-text-light max-w-3xl mx-auto leading-relaxed px-4">
            {t('subtitle')}
          </p>
          {t.has('disclaimer') && (
            <p className="mx-auto mt-6 max-w-3xl rounded-xl border border-gold/20 bg-trading-bg-card px-4 py-3 text-sm text-trading-text-light">
              {t('disclaimer')}
            </p>
          )}
        </div>

        {/* Search */}
        <ActualitesFilters 
          searchParams={params}
        />

        <div className="grid lg:grid-cols-4 gap-6 md:gap-8 mt-8 sm:mt-10 md:mt-12">
          {/* Main Content */}
          <div className="lg:col-span-3">
            {articles.length === 0 ? (
              <Card className="bg-trading-bg-card shadow-lg">
                <CardContent className="p-6 sm:p-8 md:p-12 text-center">
                  <Search className="h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 text-gold/30 mx-auto mb-4" />
                  <h3 className="text-xl sm:text-2xl font-bold text-gold mb-3 sm:mb-4 font-serif">
                    {t('noArticles')}
                  </h3>
                  <p className="text-sm sm:text-base text-trading-text-light mb-4 sm:mb-6">
                    {params.search 
                      ? t('noArticlesSearch')
                      : t('noArticlesYet')
                    }
                  </p>
                  {params.search && (
                    <Link href="/trading/actualites">
                      <Button variant="luxury" className="text-sm sm:text-base">
                        {t('viewAll')}
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Results count */}
                <div className="mb-4 sm:mb-6 flex items-center justify-between px-2">
                  <p className="text-sm sm:text-base text-trading-text-light font-medium">
                    {articles.length > 1 ? t('resultsCountPlural', { count: articles.length }) : t('resultsCount', { count: articles.length })}
                  </p>
                </div>

                {/* Articles Grid */}
                <div className="grid gap-4 sm:gap-6 md:gap-8 md:grid-cols-2">
                  {articles.map((article) => (
                    <Link key={article.id} href={`/trading/actualites/${article.slug}`}>
                      <Card className="h-full overflow-hidden bg-trading-bg-card hover:shadow-xl transition-all luxury-card shadow-lg hover:shadow-gold/20 transform hover:scale-[1.02] hover:-translate-y-1">
                        <div className="relative h-40 sm:h-48 md:h-56 w-full overflow-hidden rounded-t-xl">
                          <ArticleCover
                            brand="trading"
                            title={getLocalizedText(article.title, locale)}
                            excerpt={getLocalizedText(article.excerpt, locale)}
                            category={article.category}
                            slug={article.slug}
                            locale={locale}
                            size="card"
                            assigned={coverMap[article.slug]}
                            className="absolute inset-0"
                          />
                          <Badge
                            className={`absolute top-2 sm:top-3 md:top-4 left-2 sm:left-3 md:left-4 z-10 text-xs ${categoryColors[article.category] || categoryColors.NOUVEAUTES}`}
                          >
                            {t(`categories.${article.category}`)}
                          </Badge>
                        </div>
                        <CardHeader className="p-4 sm:p-5 md:p-6">
                          <CardTitle className="text-lg sm:text-xl text-gold font-serif mb-2 sm:mb-3 line-clamp-2">
                            {getLocalizedText(article.title, locale)}
                          </CardTitle>
                          {getLocalizedText(article.excerpt, locale) && (
                            <CardDescription className="text-sm sm:text-base text-trading-text-light line-clamp-3">
                              {getLocalizedText(article.excerpt, locale)}
                            </CardDescription>
                          )}
                        </CardHeader>
                        <CardContent className="p-4 sm:p-5 md:p-6 pt-0">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0 text-xs sm:text-sm text-trading-text-light mb-3 sm:mb-4">
                            <div className="flex items-center gap-2">
                              <Calendar className="h-3 w-3 sm:h-4 sm:w-4" />
                              {article.publishedAt ? (
                                <span>
                                  {new Date(article.publishedAt).toLocaleDateString('fr-FR', {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric'
                                  })}
                                </span>
                              ) : (
                                <span>{t('dateNotAvailable')}</span>
                              )}
                            </div>
                            {article.views > 0 && (
                              <div className="flex items-center gap-2">
                                <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                                <span>{article.views}</span>
                              </div>
                            )}
                          </div>
                          <Button 
                            variant="luxuryGhost"
                            className="w-full group text-sm sm:text-base"
                          >
                            {t('readMore')}
                            <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4 ml-2 group-hover:translate-x-1 transition-transform" />
                          </Button>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6 md:space-y-8">
            {/* Popular Articles */}
            {popularArticles.length > 0 && (
              <Card className="bg-trading-bg-card shadow-lg">
                <CardHeader className="bg-gradient-to-r from-gold/10 to-transparent p-4 sm:p-6">
                  <CardTitle className="text-base sm:text-lg text-gold font-serif flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
                    {t('popularArticles')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 sm:p-6">
                  <div className="space-y-3 sm:space-y-4">
                    {popularArticles.map((article) => (
                      <Link 
                        key={article.id} 
                        href={`/trading/actualites/${article.slug}`}
                        className="block group"
                      >
                        <div className="flex gap-2 sm:gap-3 p-2 sm:p-3 rounded-lg hover:bg-gold/5 transition-colors">
                          <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 overflow-hidden rounded-lg">
                            <ArticleCover
                              brand="trading"
                              title={getLocalizedText(article.title, locale)}
                              excerpt={getLocalizedText(article.excerpt, locale)}
                              category={article.category}
                              slug={article.slug}
                              locale={locale}
                              size="thumb"
                              assigned={coverMap[article.slug]}
                              className="absolute inset-0"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs sm:text-sm font-semibold text-gold line-clamp-2 group-hover:text-gold-dark transition-colors">
                              {getLocalizedText(article.title, locale)}
                            </h4>
                            <div className="flex items-center gap-2 mt-1 text-xs text-trading-text-light">
                              <Eye className="h-3 w-3" />
                              <span>{article.views} {t('views')}</span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Categories Info */}
            <Card className="bg-trading-bg-card shadow-lg">
              <CardHeader className="bg-gradient-to-r from-gold/10 to-transparent p-4 sm:p-6">
                <CardTitle className="text-base sm:text-lg text-gold font-serif">{t('categoriesTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-6">
                <div className="space-y-2 sm:space-y-3">
                  {['NOUVEAUTES', 'CONSEILS_ACHAT', 'ACTUALITES_MARCHE', 'GUIDES_PRATIQUES'].map((key) => (
                    <div
                      key={key}
                      className="flex items-center justify-between p-2 sm:p-3 rounded-lg bg-gold/5"
                    >
                      <span className="text-xs sm:text-sm text-trading-text-dark font-medium">{t(`categories.${key}`)}</span>
                      {categoryCounts[key] && (
                        <Badge variant="outline" className="border-gold/30 text-xs sm:text-sm">
                          {categoryCounts[key]}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* CTA */}
            <Card className="bg-gradient-to-br from-gold/10 via-gold/5 to-transparent">
              <CardContent className="p-4 sm:p-6 text-center">
                <h3 className="text-base sm:text-lg font-bold text-gold mb-2 sm:mb-3 font-serif">
                  {t('cta.title')}
                </h3>
                <p className="text-xs sm:text-sm text-trading-text-light mb-3 sm:mb-4">
                  {t('cta.description')}
                </p>
                <Link href="/trading/vehicles/neuf">
                  <Button variant="luxury" className="w-full text-sm sm:text-base">
                    {t('cta.button')}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
