import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  TrendingUp,
  Search,
  Shield,
  FileText,
  CheckCircle2,
  ArrowRight,
  Users,
  Building2,
  Globe,
} from "lucide-react"
import { TRITONIS_CATALOGUE_URL } from "@/lib/amen-sourcing"

export const dynamic = "force-dynamic"

export default async function DomainesPage() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "amen.domaines" })
  const vehiclesUrl = TRITONIS_CATALOGUE_URL

  const domaines = [
    {
      id: "sourcing",
      icon: Search,
      title: t("sourcing.title"),
      description: t("sourcing.description"),
      features: [
        t("sourcing.features.fournisseurs"),
        t("sourcing.features.prix"),
        t("sourcing.features.securite"),
        t("sourcing.features.qualite"),
      ],
      color: "from-amen-primary-light to-amen-accent",
    },
    {
      id: "risques",
      icon: Shield,
      title: t("risques.title"),
      description: t("risques.description"),
      features: [
        t("risques.features.audit"),
        t("risques.features.conformite"),
        t("risques.features.homologation"),
        t("risques.features.prevention"),
      ],
      color: "from-amen-accent to-amen-accent-light",
    },
    {
      id: "administratif",
      icon: FileText,
      title: t("administratif.title"),
      description: t("administratif.description"),
      features: [
        t("administratif.features.douane"),
        t("administratif.features.administration"),
        t("administratif.features.formalites"),
        t("administratif.features.interface"),
      ],
      color: "from-amen-accent-light to-amen-primary-soft",
    },
    {
      id: "fcr",
      icon: TrendingUp,
      title: t("fcr.title"),
      description: t("fcr.description"),
      features: [
        t("fcr.features.diagnostic"),
        t("fcr.features.montage"),
        t("fcr.features.optimisation"),
        t("fcr.features.suivi"),
      ],
      color: "from-amen-primary to-amen-primary-light",
    },
  ]

  return (
    <main className="min-h-screen pt-24">
      <section className="relative overflow-hidden bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-16 text-white md:py-24">
        <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')]" />
        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="mx-auto max-w-4xl text-center">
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

      <section className="bg-amen-bg px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
              {t("title")}
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
              {t("subtitle")}
            </p>
          </div>

          <div className="space-y-12">
            {domaines.map((domaine) => {
              const Icon = domaine.icon
              return (
                <div
                  key={domaine.id}
                  id={domaine.id}
                  className="scroll-mt-24 rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-8 transition-all duration-300 hover:border-amen-primary hover:shadow-xl md:p-12"
                >
                  <div className="grid items-center gap-12 md:grid-cols-2">
                    <div>
                      <div
                        className={`mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${domaine.color} shadow-lg`}
                      >
                        <Icon className="h-10 w-10 text-white" />
                      </div>
                      <h3 className="mb-4 font-serif text-3xl font-bold text-amen-text-dark">
                        {domaine.title}
                      </h3>
                      {domaine.description ? (
                        <p className="mb-6 text-lg leading-relaxed text-amen-text-light">
                          {domaine.description}
                        </p>
                      ) : null}
                      <ul className="space-y-3">
                        {domaine.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-3">
                            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-amen-primary" />
                            <span className="leading-relaxed text-amen-text-light">
                              {feature}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div
                      className={`rounded-2xl bg-gradient-to-br ${domaine.color} p-8 text-white`}
                    >
                      <div className="space-y-4">
                        <div className="mb-6 flex items-center gap-3">
                          <Icon className="h-8 w-8 text-white" />
                          <h4 className="text-xl font-semibold">{domaine.title}</h4>
                        </div>
                        {domaine.id === "fcr" ? (
                          <p className="text-sm leading-relaxed text-white/90">
                            {t.has("fcr.panelNote")
                              ? t("fcr.panelNote")
                              : domaine.title}
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {domaine.features.map((feature) => (
                              <div key={feature} className="flex items-start gap-3">
                                <div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-white/80" />
                                <span className="text-sm leading-relaxed text-white/90">
                                  {feature}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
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
              {t("approach.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
              {t("approach.subtitle")}
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <Card className="border-amen-gray-dark bg-amen-bg text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light">
                  <Users className="h-8 w-8 text-white" />
                </div>
                <CardTitle className="text-xl text-amen-text-dark">
                  {t("approach.personal.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed text-amen-text-light">
                  {t("approach.personal.description")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="border-amen-gray-dark bg-amen-bg text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light">
                  <Building2 className="h-8 w-8 text-white" />
                </div>
                <CardTitle className="text-xl text-amen-text-dark">
                  {t("approach.expert.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed text-amen-text-light">
                  {t("approach.expert.description")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="border-amen-gray-dark bg-amen-bg text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light">
                  <Globe className="h-8 w-8 text-white" />
                </div>
                <CardTitle className="text-xl text-amen-text-dark">
                  {t("approach.complete.title")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed text-amen-text-light">
                  {t("approach.complete.description")}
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
                {t("cta.button")}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/amen/tarif">
              <Button
                size="lg"
                variant="outline"
                className="h-auto border-2 border-white bg-transparent px-8 py-6 text-lg font-semibold text-white hover:bg-white/10"
              >
                {t.has("cta.buttonSecondary")
                  ? t("cta.buttonSecondary")
                  : "Tarifs"}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
