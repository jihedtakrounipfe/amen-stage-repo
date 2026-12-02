import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { getQuoteRequestById, linkQuoteRequestToQuote } from "@/app/actions/quote-request"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { ArrowLeft, FileText, Mail, Phone, MapPin, Calendar } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import { fr } from "date-fns/locale"
import { CreateQuoteButton } from "./CreateQuoteButton"

export default async function QuoteRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:devis:read")

  const { id } = await params
  const result = await getQuoteRequestById(id)

  if (!result.success || !result.request) {
    notFound()
  }

  const request = result.request

  const statusColors: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    PROCESSED: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    CONVERTED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    ARCHIVED: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/admin/trading/quote-requests"
            className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 mb-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour aux demandes
          </Link>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Demande de devis
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={statusColors[request.status] || statusColors.NEW}>
            {request.status}
          </Badge>
          {request.status === "NEW" && (
            <CreateQuoteButton requestId={request.id} request={request} />
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Informations du prospect */}
        <Card>
          <CardHeader>
            <CardTitle>Informations du prospect</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <FileText className="h-5 w-5 text-slate-600 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Nom</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">{request.name}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <Mail className="h-5 w-5 text-slate-600 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Email</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">{request.email}</p>
              </div>
            </div>
            {request.phone && (
              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <Phone className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                </div>
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Téléphone</p>
                  <p className="font-medium text-slate-900 dark:text-slate-100">{request.phone}</p>
                </div>
              </div>
            )}
            {request.whatsapp && (
              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <Phone className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                </div>
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">WhatsApp</p>
                  <p className="font-medium text-slate-900 dark:text-slate-100">{request.whatsapp}</p>
                </div>
              </div>
            )}
            {request.country && (
              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <MapPin className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                </div>
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Pays</p>
                  <p className="font-medium text-slate-900 dark:text-slate-100">{request.country}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contexte de la demande */}
        <Card>
          <CardHeader>
            <CardTitle>Contexte</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {request.vehicle ? (
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Véhicule</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {request.vehicle.brand} {request.vehicle.model} {request.vehicle.year}
                </p>
                {request.vehicle.price && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Prix: ${request.vehicle.price.toLocaleString()}
                  </p>
                )}
                <Link
                  href={`/admin/trading/vehicles/${request.vehicle.id}`}
                  className="text-sm text-blue-600 dark:text-blue-400 hover:underline mt-2 inline-block"
                >
                  Voir le véhicule →
                </Link>
              </div>
            ) : (
              <p className="text-sm text-slate-400 dark:text-slate-500">Aucun véhicule spécifié</p>
            )}
            {request.destinationCountry && (
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Destination</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">{request.destinationCountry}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Source</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{request.source || "N/A"}</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <Calendar className="h-5 w-5 text-slate-600 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Date de création</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {formatDistanceToNow(new Date(request.createdAt), {
                    addSuffix: true,
                    locale: fr,
                  })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Message */}
      {request.message && (
        <Card>
          <CardHeader>
            <CardTitle>Message</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{request.message}</p>
          </CardContent>
        </Card>
      )}

      {/* Devis créé */}
      {request.convertedToQuote && (
        <Card>
          <CardHeader>
            <CardTitle>Devis créé</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Devis</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {request.convertedToQuote.number}
                </p>
              </div>
              <Link href={`/admin/trading/facturation/devis/${request.convertedToQuote.id}`}>
                <Button variant="outline">Voir le devis</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
