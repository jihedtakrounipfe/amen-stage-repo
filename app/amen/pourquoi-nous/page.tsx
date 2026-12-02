import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import Link from "next/link"
import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Shield,
  Handshake,
  Route,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Lock,
  ShieldCheck,
  FileX,
  FileText,
} from "lucide-react"
import { TRITONIS_CATALOGUE_URL } from "@/lib/amen-sourcing"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "amen.risques" })

  return {
    title: t("meta.title"),
    description: t("meta.description"),
  }
}

export default async function PourquoiNousPage() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "amen.risques" })
  const vehiclesUrl = TRITONIS_CATALOGUE_URL

  const vigilancePoints = [
    {
      icon: Handshake,
      title: t("homologation.title"),
      subtitle: t("homologation.subtitle"),
      description: t("homologation.description"),
      risks: [
        t("homologation.risks.refus"),
        t("homologation.risks.normes"),
        t("homologation.risks.technique"),
        t("homologation.risks.delais"),
      ],
      solutions: [
        t("homologation.solutions.audit"),
        t("homologation.solutions.verification"),
        t("homologation.solutions.conformite"),
        t("homologation.solutions.prevention"),
      ],
      color: "from-amen-primary to-amen-primary-light",
    },
    {
      icon: Route,
      title: t("bancaire.title"),
      subtitle: t("bancaire.subtitle"),
      description: t("bancaire.description"),
      risks: [
        t("bancaire.risks.legalite"),
        t("bancaire.risks.procedures"),
        t("bancaire.risks.change"),
        t("bancaire.risks.transfert"),
      ],
      solutions: [
        t("bancaire.solutions.guidance"),
        t("bancaire.solutions.procedures"),
        t("bancaire.solutions.legalite"),
        t("bancaire.solutions.accompagnement"),
      ],
      color: "from-amen-primary-light to-amen-accent",
    },
    {
      icon: FileText,
      title: t("administration.title"),
      subtitle: t("administration.subtitle"),
      description: t("administration.description"),
      risks: [
        t("administration.risks.documents"),
        t("administration.risks.douane"),
        t("administration.risks.delais"),
        t("administration.risks.eligibilite"),
      ],
      solutions: [
        t("administration.solutions.orientation"),
        t("administration.solutions.cadrage"),
        t("administration.solutions.fcr"),
        t("administration.solutions.eligibilite"),
      ],
      color: "from-amen-accent-light to-amen-primary-soft",
    },
    {
      icon: ShieldCheck,
      title: t("invisibilite.title"),
      subtitle: t("invisibilite.subtitle"),
      description: t("invisibilite.description"),
      risks: [
        t("invisibilite.risks.complexite"),
        t("invisibilite.risks.interlocuteurs"),
        t("invisibilite.risks.documents"),
        t("invisibilite.risks.suivi"),
      ],
      solutions: [
        t("invisibilite.solutions.unique"),
        t("invisibilite.solutions.centralisation"),
        t("invisibilite.solutions.dashboard"),
        t("invisibilite.solutions.transparence"),
      ],
      color: "from-amen-accent to-amen-accent-light",
    },
  ]

  return (
    <main className="min-h-screen pt-24">
      <section className="relative overflow-hidden bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-16 text-white md:py-24">
        <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')]" />
        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-2 backdrop-blur-sm">
              <Shield className="h-5 w-5 text-white" />
              <span className="text-sm font-semibold uppercase tracking-wide text-white">
                {t("hero.badge")}
              </span>
            </div>
            <h1 className="mb-6 font-serif text-4xl font-bold leading-tight md:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mb-8 text-xl leading-relaxed text-white/90 md:text-2xl">
              {t("hero.subtitle")}
            </p>
            <p className="mx-auto max-w-2xl text-lg text-white/80">
              {t("hero.description")}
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

      <section className="bg-amen-bg px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
              {t("vigilance.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
              {t("vigilance.subtitle")}
            </p>
          </div>

          <div className="space-y-16">
            {vigilancePoints.map((point, index) => {
              const Icon = point.icon
              return (
                <div
                  key={index}
                  className="rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-8 transition-all duration-300 hover:border-amen-primary hover:shadow-xl md:p-12"
                >
                  <div className="grid gap-12 md:grid-cols-2">
                    <div>
                      <div
                        className={`mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${point.color} shadow-lg`}
                      >
                        <Icon className="h-10 w-10 text-white" />
                      </div>
                      <h3 className="mb-2 font-serif text-3xl font-bold text-amen-text-dark">
                        {point.title}
                      </h3>
                      <p className="mb-4 text-lg font-semibold text-amen-primary">
                        {point.subtitle}
                      </p>
                      <p className="mb-8 leading-relaxed text-amen-text-light">
                        {point.description}
                      </p>
                    </div>

                    <div className="space-y-6">
                      <Card className="border-red-200 bg-red-50">
                        <CardHeader>
                          <div className="mb-2 flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5 text-red-600" />
                            <CardTitle className="text-lg text-red-900">
                              {t("risks.title")}
                            </CardTitle>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <ul className="space-y-2">
                            {point.risks.map((risk, riskIndex) => (
                              <li key={riskIndex} className="flex items-start gap-2">
                                <FileX className="mt-1 h-4 w-4 flex-shrink-0 text-red-600" />
                                <span className="text-sm text-red-800">{risk}</span>
                              </li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>

                      <Card className="border-green-200 bg-green-50">
                        <CardHeader>
                          <div className="mb-2 flex items-center gap-2">
                            <CheckCircle2 className="h-5 w-5 text-green-600" />
                            <CardTitle className="text-lg text-green-900">
                              {t("solutions.title")}
                            </CardTitle>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <ul className="space-y-2">
                            {point.solutions.map((solution, solutionIndex) => (
                              <li key={solutionIndex} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-green-600" />
                                <span className="text-sm text-green-800">{solution}</span>
                              </li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      <section className="bg-amen-bg-card px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
              {t("process.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
              {t("process.subtitle")}
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <Card className="border-amen-gray-dark bg-amen-bg text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light">
                  <Lock className="h-8 w-8 text-white" />
                </div>
                <CardTitle className="text-xl text-amen-text-dark">
                  {t("process.step1.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed text-amen-text-light">
                  {t("process.step1.description")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="border-amen-gray-dark bg-amen-bg text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light">
                  <Shield className="h-8 w-8 text-white" />
                </div>
                <CardTitle className="text-xl text-amen-text-dark">
                  {t("process.step2.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed text-amen-text-light">
                  {t("process.step2.description")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="border-amen-gray-dark bg-amen-bg text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light">
                  <CheckCircle2 className="h-8 w-8 text-white" />
                </div>
                <CardTitle className="text-xl text-amen-text-dark">
                  {t("process.step3.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed text-amen-text-light">
                  {t("process.step3.description")}
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-20 text-white">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="mb-6 font-serif text-4xl font-bold md:text-5xl">
            {t("cta.title")}
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-xl text-white/90">
            {t("cta.description")}
          </p>
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link href={vehiclesUrl}>
              <Button
                size="lg"
                className="h-auto bg-white px-8 py-6 text-lg font-semibold text-amen-primary shadow-xl hover:bg-amen-bg-soft"
              >
                {t.has("cta.vehicles") ? t("cta.vehicles") : "Catalogue Tritonis Motors"}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/amen/tarif">
              <Button
                size="lg"
                variant="outline"
                className="h-auto border-white/40 bg-transparent px-8 py-6 text-lg font-semibold text-white hover:bg-white/10"
              >
                {t.has("cta.tarif") ? t("cta.tarif") : "Tarifs"}
              </Button>
            </Link>
            <Link href="/amen/contact">
              <Button
                size="lg"
                variant="outline"
                className="h-auto border-white/40 bg-transparent px-8 py-6 text-lg font-semibold text-white hover:bg-white/10"
              >
                {t("cta.button")}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
