import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { HelpCircle } from "lucide-react"
import Image from "next/image"
import { getTranslations } from "next-intl/server"
import { getCompanyName } from "@/lib/brand"
import Link from "next/link"

const companyName = getCompanyName("trading")

export const metadata = {
  title: `FAQ - ${companyName}`,
  description:
    "Questions fréquentes sur Tritonis Motors, les véhicules d'Asie et l'export.",
}

export default async function FAQPage() {
  const t = await getTranslations({ locale: "fr", namespace: "trading" })
  const tunisiaHint = t.has("services.tunisiaAudience.hint")
    ? t("services.tunisiaAudience.hint")
    : undefined
  const scriptAnswer = t.has("faq.scriptAnswer")
    ? t("faq.scriptAnswer")
    : `Nous vendons et exportons votre véhicule via ${companyName} — Asie (Chine, Japon, Corée), devis CIF ou FOB selon votre destination.`

  const faqCategories = [
    {
      title: "Achat & Tritonis Motors",
      questions: [
        {
          question: `Que vend ${companyName} ?`,
          answer: `${companyName} vend et exporte des véhicules neufs et d'occasion sourcés en Chine, au Japon et en Corée, avec des devis CIF ou FOB selon votre destination. Marque de Tritonis Global Trading (Canada).`,
        },
        {
          question: "Comment obtenir un devis ?",
          answer: scriptAnswer,
        },
        {
          question: "Proposez-vous du neuf et de l'occasion ?",
          answer:
            "Oui. Notre catalogue couvre les véhicules neufs et d'occasion, sélectionnés en priorité en Chine, au Japon et en Corée.",
        },
      ],
    },
    {
      title: "Régime FCR",
      questions: [
        {
          question: "Qu'est-ce que le régime FCR ?",
          answer:
            "Le régime FCR (Franchise de Changement de Résidence) permet aux Tunisiens résidant à l'étranger d'importer un véhicule avec des avantages fiscaux, sous conditions. Nous vendons le véhicule éligible ; le dossier administratif est traité par Amen Global Assistance.",
        },
        {
          question: `${companyName} traite-t-il mon dossier FCR ?`,
          answer:
            "Non. Tritonis Motors sélectionne, vend et expédie le véhicule. Le dossier administratif est pris en charge par Amen Global Assistance en Tunisie.",
        },
        {
          question: "Les véhicules électriques / hybrides sont-ils éligibles ?",
          answer:
            "Oui. Le régime électrique / hybride rechargeable est un régime actif à conserver. Les véhicules concernés restent éligibles selon leur profil.",
        },
      ],
    },
    {
      title: "Amen & sourcing",
      forTunisia: true,
      questions: [
        {
          question: "Amen vend-il des voitures ?",
          answer:
            "Non. Amen Global Assistance ne vend pas de véhicules (réglementation tunisienne). Amen assure le sourcing ; la vente et l'export passent par Tritonis Motors.",
        },
        {
          question: "Combien coûte l'accompagnement Amen ?",
          answer:
            "Le détail est indiqué sur la page Tarifs d'Amen Global Assistance. Le parcours recommandé mène au catalogue Tritonis Motors.",
        },
        {
          question: "Puis-je imposer mon propre fournisseur ?",
          answer:
            "Possible sur devis, cas par cas (inspection / mission). Tritonis Motors peut accepter ou refuser le fournisseur. Aucun montant public n'est affiché.",
        },
        {
          question: "Le programme Famille est-il disponible ?",
          answer:
            "Pas encore. Le programme n'est pas applicable pour le moment en Tunisie. Nous l'afficherons dès que le cadre légal le permettra.",
        },
      ],
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg pt-20">
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center p-4 bg-gold/10 rounded-full mb-6">
            <HelpCircle className="h-10 w-10 text-gold" />
          </div>
          <h1 className=" text-4xl md:text-5xl font-bold text-gold-gradient mb-4 font-serif">
            FAQ
          </h1>
          <p className="text-trading-text-light max-w-2xl mx-auto">
            {t.has("faq.intro")
              ? t("faq.intro")
              : `Questions fréquentes sur ${companyName}, les véhicules d'Asie et le partenariat Amen.`}
          </p>
        </div>

        <div className="space-y-8">
          {faqCategories.map((category) => (
            <Card key={category.title} className="relative border-gold/20 bg-trading-bg-card">
              {"forTunisia" in category && category.forTunisia && (
                <Image
                  src="/trading/drapeau-tunisie.jpg"
                  alt=""
                  width={40}
                  height={40}
                  className="absolute top-5 right-5 h-10 w-10 rounded-full object-cover ring-2 ring-gold/25 shadow-sm"
                  title={tunisiaHint}
                />
              )}
              <CardHeader>
                <CardTitle className="text-gold font-serif">{category.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full">
                  {category.questions.map((item, index) => (
                    <AccordionItem key={index} value={`${category.title}-${index}`}>
                      <AccordionTrigger className="text-left text-trading-text-dark">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-trading-text-light leading-relaxed">
                        {item.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-trading-text-light mb-4">Une autre question ?</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/trading/vehicles/neuf">
              <Button variant="luxury">Voir le catalogue</Button>
            </Link>
            <Link href="/trading/contact">
              <Button variant="luxuryOutline">Nous contacter</Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
