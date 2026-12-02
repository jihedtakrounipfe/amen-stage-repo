import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { cookies } from "next/headers"
import { getDisplayCurrencyFromCookies } from "@/lib/currency"
import { safeGetUsdToCurrencyRate } from "@/lib/fx"
import { formatUsdAsClientCurrency } from "@/lib/money"

const statusSteps = [
  "NOUVEAU",
  "SOURCING",
  "ACHAT",
  "TRANSPORT",
  "DOUANE",
  "VALIDE",
  "LIVRE",
]

function getStatusIndex(status: string): number {
  return statusSteps.indexOf(status) >= 0 ? statusSteps.indexOf(status) : 0
}

function getStatusProgress(status: string): number {
  const index = getStatusIndex(status)
  return ((index + 1) / statusSteps.length) * 100
}

export default async function DossierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await auth()
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const requestedCurrency = getDisplayCurrencyFromCookies({ cookieStore, locale })
  const { rate: usdToTargetRate, effectiveTargetCurrency } = await safeGetUsdToCurrencyRate(requestedCurrency)

  if (!session?.user) {
    redirect("/login")
  }

  const dossier = await prisma.dossier.findFirst({
    where: { id, businessUnit: "AMEN" },
    include: {
      vehicle: true,
      documents: {
        orderBy: { createdAt: "desc" },
      },
      user: true,
    },
  })

  if (!dossier) {
    notFound()
  }

  if (dossier.userId !== session.user.id && session.user.role !== "ADMIN" && session.user.role !== "AGENT") {
    redirect("/dashboard")
  }

  const currentStepIndex = getStatusIndex(dossier.status)
  const progress = getStatusProgress(dossier.status)

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-8 text-4xl font-bold text-amen-blue">
          Dossier #{dossier.id.slice(0, 8)}
        </h1>

        {/* Status Timeline */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>État d&apos;avancement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={progress} className="h-2" />
            <div className="flex justify-between text-sm">
              {statusSteps.map((step, index) => (
                <div
                  key={step}
                  className={`flex flex-col items-center ${
                    index <= currentStepIndex ? "text-amen-blue" : "text-gray-400"
                  }`}
                >
                  <div
                    className={`mb-2 h-3 w-3 rounded-full ${
                      index <= currentStepIndex
                        ? "bg-amen-blue"
                        : "bg-gray-300"
                    }`}
                  />
                  <span className="text-xs">{step.replace("_", " ")}</span>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Badge
                variant={
                  dossier.status === "LIVRE"
                    ? "default"
                    : dossier.status === "VALIDE"
                    ? "secondary"
                    : "outline"
                }
                className="text-lg px-4 py-2"
              >
                {dossier.status.replace("_", " ")}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Vehicle Info */}
        {dossier.vehicle && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Véhicule</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg">
                {dossier.vehicle.brand} {dossier.vehicle.model} ({dossier.vehicle.year})
              </p>
              <p className="text-amen-gray">
                Prix:{" "}
                {formatUsdAsClientCurrency({
                  amountUsd: dossier.vehicle.price,
                  targetCurrency: effectiveTargetCurrency,
                  locale,
                  usdToTargetRate,
                })}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Documents */}
        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent>
            {dossier.documents.length === 0 ? (
              <p className="text-gray-500">Aucun document déposé</p>
            ) : (
              <div className="space-y-2">
                {dossier.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded border p-3"
                  >
                    <div>
                      <p className="font-medium">{doc.name}</p>
                      <p className="text-sm text-gray-500">
                        {doc.type.replace("_", " ")} •{" "}
                        {new Date(doc.createdAt).toLocaleDateString("fr-FR")}
                      </p>
                    </div>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amen-blue hover:underline"
                    >
                      Télécharger
                    </a>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notes */}
        {dossier.notes && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-gray-700">{dossier.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

