import { prisma } from "@/lib/prisma"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Calendar, Eye, ArrowLeft } from "lucide-react"
import { ArticleCover } from "@/components/article-cover"
import { buildUniqueCoverMap, coverItemsFromArticles } from "@/lib/article-cover"
import { Button } from "@/components/ui/button"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getLocalizedText } from "@/lib/i18n"
import { sanitizeArticleHtml } from "@/lib/article-html"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getFcrSiteUrl } from "@/lib/amen-host"

export const dynamic = 'force-dynamic'

const categoryColors: Record<string, string> = {
  REGLEMENTATION: "bg-amen-primary/10 text-amen-primary border-amen-primary/30",
  FISCAL: "bg-amen-accent/10 text-amen-accent border-amen-accent/30",
  OPPORTUNITES: "bg-amen-primary-soft/10 text-amen-primary-soft border-amen-primary-soft/30",
  CONSEILS: "bg-amen-accent-light/10 text-amen-accent-light border-amen-accent-light/30",
}

interface ArticlePageProps {
  params: Promise<{ slug: string }>
}

async function getPublishedAmenArticle(slug: string) {
  if (!process.env.DATABASE_URL?.startsWith("mysql://")) return null
  try {
    return await prisma.article.findFirst({
      where: { slug, status: "PUBLISHED", businessUnit: "AMEN" },
    })
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const article = await getPublishedAmenArticle(slug)
  if (!article) return { title: "Article" }

  const title = getLocalizedText(article.title, locale) || "Article"
  const description =
    getLocalizedText(article.excerpt, locale)?.slice(0, 160) ||
    `Veille légale automobile — ${title}`
  const canonical = `${getFcrSiteUrl()}/veille-legale/${slug}`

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

export default async function VeilleLegaleArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  const t = await getTranslations({ locale, namespace: 'amen.veille' })
  let article: any = await getPublishedAmenArticle(slug)
  
  try {
    if (article && process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      await prisma.article.update({
        where: { id: article.id },
        data: {
          views: {
            increment: 1,
          },
        },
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

  const title = getLocalizedText(article.title, locale)
  const content = getLocalizedText(article.content, locale)
  const excerpt = getLocalizedText(article.excerpt, locale)
  const category = article.category || 'CONSEILS'

  let catalogRows: any[] = []
  try {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('mysql://')) {
      catalogRows = await prisma.article.findMany({
        where: { status: 'PUBLISHED', businessUnit: 'AMEN' },
        select: { slug: true, title: true, excerpt: true, category: true },
      })
    }
  } catch {
    catalogRows = []
  }
  const coverMap = buildUniqueCoverMap(
    coverItemsFromArticles(catalogRows.length ? catalogRows : [article], locale)
  )

  return (
    <main className="min-h-screen pt-24 bg-amen-bg">
      <article className="mx-auto max-w-4xl px-4 py-16">
        {/* Back Button */}
        <Link href="/amen/veille-legale">
          <Button variant="ghost" className="mb-8 text-amen-primary hover:text-amen-primary-dark">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('back')}
          </Button>
        </Link>

        {/* Article Header */}
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <Badge className={categoryColors[category] || categoryColors.CONSEILS}>
              {category}
            </Badge>
            <div className="flex items-center gap-4 text-amen-text-soft text-sm">
              <div className="flex items-center gap-2">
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
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4" />
                <span>{article.views || 0} {t('views')}</span>
              </div>
            </div>
          </div>
          <div className="relative mb-8 h-64 w-full overflow-hidden rounded-2xl md:h-96">
            <ArticleCover
              brand="amen"
              title={title}
              excerpt={excerpt}
              category={category}
              slug={article.slug}
              locale={locale}
              size="hero"
              assigned={coverMap[article.slug]}
              className="absolute inset-0"
            />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-amen-text-dark mb-6 font-serif leading-tight">
            {title}
          </h1>
          {excerpt && (
            <p className="text-xl text-amen-text-light leading-relaxed">
              {excerpt}
            </p>
          )}
        </header>

        {t.has("disclaimer.text") && (
          <div className="mb-8 rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-5">
            <p className="mb-1 font-serif text-sm font-semibold text-amen-text-dark">
              {t("disclaimer.title")}
            </p>
            <p className="text-sm leading-relaxed text-amen-text-light">
              {t("disclaimer.text")}
            </p>
          </div>
        )}

        {/* Article Content */}
        <Card className="bg-amen-bg-card border-amen-gray-dark">
          <CardContent className="p-8 md:p-12">
            <div 
              className="prose prose-lg max-w-none text-amen-text-dark"
              dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(content) }}
            />
          </CardContent>
        </Card>

        {/* Back to List */}
        <div className="mt-12 text-center">
          <Link href="/amen/veille-legale">
            <Button className="bg-amen-primary hover:bg-amen-primary-dark text-white">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('backToList')}
            </Button>
          </Link>
        </div>
      </article>
    </main>
  )
}

