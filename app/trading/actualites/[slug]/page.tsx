import { prisma } from "@/lib/prisma"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Calendar, Eye, ArrowLeft, Share2 } from "lucide-react"
import { ArticleCover } from "@/components/article-cover"
import { buildUniqueCoverMap, coverItemsFromArticles } from "@/lib/article-cover"
import { Button } from "@/components/ui/button"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getLocalizedText } from "@/lib/i18n"
import { sanitizeArticleHtml } from "@/lib/article-html"
import { getLocale, getTranslations } from "next-intl/server"
import { getCompanyName } from "@/lib/brand"

export const dynamic = 'force-dynamic'

const categoryLabels: Record<string, string> = {
  NOUVEAUTES: "Nouveautés",
  CONSEILS_ACHAT: "Conseils d'achat",
  ACTUALITES_MARCHE: "Actualités marché",
  GUIDES_PRATIQUES: "Guides pratiques",
}

const categoryColors: Record<string, string> = {
  NOUVEAUTES: "badge-on-media",
  CONSEILS_ACHAT: "badge-on-media badge-on-media-crimson",
  ACTUALITES_MARCHE: "badge-on-media badge-on-media-ink",
  GUIDES_PRATIQUES: "badge-on-media badge-on-media-gold",
}

interface ArticlePageProps {
  params: Promise<{ slug: string }>
}

async function getPublishedTradingArticle(slug: string) {
  if (!process.env.DATABASE_URL?.startsWith("mysql://")) return null
  try {
    return await prisma.article.findFirst({
      where: { slug, status: "PUBLISHED", businessUnit: "TRADING" },
    })
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params
  const locale = await getLocale()
  const article = await getPublishedTradingArticle(slug)
  if (!article) return { title: "Article" }

  const companyName = getCompanyName("trading")
  const title = getLocalizedText(article.title, locale) || "Article"
  const description =
    getLocalizedText(article.excerpt, locale)?.slice(0, 160) ||
    `${title} — actualités ${companyName}`
  const baseUrl = process.env.NEXT_PUBLIC_TRADING_URL || "https://www.tritonismotors.com"
  const canonical = `${baseUrl}/trading/actualites/${slug}`

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      publishedTime: article.publishedAt?.toISOString?.() || undefined,
    },
  }
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params
  const locale = await getLocale()
  const t = await getTranslations({ locale, namespace: "trading.news" })
  let article: any = await getPublishedTradingArticle(slug)
  
  try {
    if (article && process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      await prisma.article.update({
        where: { id: article.id },
        data: { views: { increment: 1 } },
      })
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Error fetching article:', error)
    }
  }

  if (!article) {
    notFound()
  }

  // Fetch related articles
  let relatedArticles: any[] = []
  let catalogRows: any[] = []
  try {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      relatedArticles = await prisma.article.findMany({
        where: {
          status: 'PUBLISHED',
          businessUnit: 'TRADING',
          category: article.category,
          id: { not: article.id },
        },
        orderBy: {
          publishedAt: 'desc',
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
      console.error('Error fetching related articles:', error)
    }
  }

  const coverMap = buildUniqueCoverMap(
    coverItemsFromArticles(catalogRows.length ? catalogRows : [article, ...relatedArticles], locale)
  )

  return (
    <div className="min-h-screen bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg pt-20">
      <div className="mx-auto max-w-4xl px-4 py-16">
        {/* Back button */}
        <Link href="/trading/actualites">
          <Button variant="luxuryGhost" className="mb-8">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour aux actualités
          </Button>
        </Link>

        <article>
          {/* Header */}
          <div className="mb-8">
            <Badge 
              className={`mb-4 ${categoryColors[article.category] || categoryColors.NOUVEAUTES}`}
            >
              {categoryLabels[article.category] || article.category}
            </Badge>
            <h1 className=" text-4xl md:text-5xl font-bold text-gold-gradient mb-6 font-serif text-shadow-gold-soft">
              {getLocalizedText(article.title, locale)}
            </h1>
            <div className="flex flex-wrap items-center gap-6 text-trading-text-light">
              {article.publishedAt && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  <span>
                    {new Date(article.publishedAt).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </span>
                </div>
              )}
              {article.author && (
                <div>
                  <span className="font-semibold">Par {article.author}</span>
                </div>
              )}
              {article.views > 0 && (
                <div className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  <span>{article.views} vues</span>
                </div>
              )}
            </div>
          </div>

          {t.has("disclaimer") && (
            <div className="mb-8 rounded-xl border border-gold/20 bg-trading-bg-card px-4 py-3 text-sm text-trading-text-light">
              {t("disclaimer")}
            </div>
          )}

          <div className="relative mb-8 h-64 w-full overflow-hidden rounded-2xl border border-gold/25 sm:h-80 md:h-96">
            <ArticleCover
              brand="trading"
              title={getLocalizedText(article.title, locale)}
              excerpt={getLocalizedText(article.excerpt, locale)}
              category={article.category}
              slug={article.slug}
              locale={locale}
              size="hero"
              assigned={coverMap[article.slug]}
              className="absolute inset-0"
            />
          </div>

          {/* Content */}
          <Card className="border-2 border-gold/20 bg-trading-bg-card shadow-lg mb-12">
            <CardContent className="p-8 md:p-12">
              <div 
                className="prose prose-lg max-w-none text-trading-text-dark leading-relaxed"
                dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(getLocalizedText(article.content, locale)) }}
              />
            </CardContent>
          </Card>

          {/* Share Section */}
          <Card className="border-2 border-gold/20 bg-gradient-to-br from-gold/5 to-transparent mb-12">
            <CardContent className="p-6">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-gold mb-2 font-serif">Partager cet article</h3>
                  <p className="text-sm text-trading-text-light">Faites découvrir cet article à vos proches</p>
                </div>
                <div className="flex gap-3">
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(getLocalizedText(article.title, locale))}&url=${typeof window !== 'undefined' ? window.location.href : ''}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center rounded-md border-2 border-gold text-gold hover:bg-gold/10 px-4 py-2 text-sm font-medium transition-colors"
                  >
                    <Share2 className="h-4 w-4 mr-2" />
                    Partager
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Related Articles */}
          {relatedArticles.length > 0 && (
            <div className="mb-12">
              <h2 className=" text-3xl font-bold text-gold-gradient mb-8 font-serif">
                Articles similaires
              </h2>
              <div className="grid gap-6 md:grid-cols-3">
                {relatedArticles.map((related) => (
                  <Link key={related.id} href={`/trading/actualites/${related.slug}`}>
                    <Card className="h-full overflow-hidden border-2 border-gold/20 bg-trading-bg-card hover:border-gold transition-all luxury-card shadow-lg hover:shadow-xl">
                      <div className="relative h-40 w-full overflow-hidden rounded-t-xl">
                        <ArticleCover
                          brand="trading"
                          title={getLocalizedText(related.title, locale)}
                          excerpt={getLocalizedText(related.excerpt, locale)}
                          category={related.category}
                          slug={related.slug}
                          locale={locale}
                          size="card"
                          assigned={coverMap[related.slug]}
                          className="absolute inset-0"
                        />
                      </div>
                      <CardContent className="p-6">
                        <h3 className="text-lg font-semibold text-gold font-serif mb-2 line-clamp-2">
                          {getLocalizedText(related.title, locale)}
                        </h3>
                        {getLocalizedText(related.excerpt, locale) && (
                          <p className="text-sm text-trading-text-light line-clamp-2">
                            {getLocalizedText(related.excerpt, locale)}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* CTA */}
          <Card className="border-2 border-gold/30 bg-gradient-to-br from-gold/10 via-gold/5 to-transparent">
            <CardContent className="p-8 text-center">
              <h3 className="text-2xl font-bold text-gold mb-4 font-serif">
                {t("cta.title")}
              </h3>
              <p className="text-trading-text-light mb-6">
                {t("cta.description")}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/trading/vehicles/neuf">
                  <Button variant="luxury">
                    {t("cta.button")}
                  </Button>
                </Link>
                <Link href="/trading/contact">
                  <Button variant="luxuryMuted">
                    Nous contacter
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </article>
      </div>
    </div>
  )
}

