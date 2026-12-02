import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getQuoteRequests } from "@/app/actions/quote-request"
import { markQuoteRequestAsProcessed } from "@/app/actions/quote-request"
import { formatDistanceToNow } from "date-fns"
import { fr } from "date-fns/locale"

export default async function QuoteRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; vehicleId?: string; search?: string }>
}) {
  await requirePermission("trading:devis:read")

  const params = await searchParams
  const filters = {
    status: params.status,
    vehicleId: params.vehicleId,
    email: params.search,
  }

  const result = await getQuoteRequests(filters)
  const requests = result.success ? result.requests : []

  const statusColors: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    PROCESSED: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    CONVERTED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    ARCHIVED: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Demandes de devis
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Gérer les demandes de devis depuis le site
        </p>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/trading/quote-requests">
          <Button
            variant={!params.status ? "default" : "outline"}
            size="sm"
          >
            Tous
          </Button>
        </Link>
        <Link href="/admin/trading/quote-requests?status=NEW">
          <Button
            variant={params.status === "NEW" ? "default" : "outline"}
            size="sm"
          >
            Nouveaux
          </Button>
        </Link>
        <Link href="/admin/trading/quote-requests?status=PROCESSED">
          <Button
            variant={params.status === "PROCESSED" ? "default" : "outline"}
            size="sm"
          >
            Traités
          </Button>
        </Link>
        <Link href="/admin/trading/quote-requests?status=CONVERTED">
          <Button
            variant={params.status === "CONVERTED" ? "default" : "outline"}
            size="sm"
          >
            Convertis
          </Button>
        </Link>
      </div>

      {/* Liste */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Nom / Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Véhicule
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Destination
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500 dark:text-slate-400">
                    Aucune demande de devis
                  </td>
                </tr>
              ) : (
                requests.map((request: any) => (
                  <tr key={request.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 dark:text-slate-400">
                      {formatDistanceToNow(new Date(request.createdAt), {
                        addSuffix: true,
                        locale: fr,
                      })}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {request.name}
                      </div>
                      <div className="text-sm text-slate-500 dark:text-slate-400">
                        {request.email}
                      </div>
                      {request.phone && (
                        <div className="text-xs text-slate-400 dark:text-slate-500">
                          {request.phone}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {request.vehicle ? (
                        <div className="text-sm text-slate-900 dark:text-slate-100">
                          {request.vehicle.brand} {request.vehicle.model} {request.vehicle.year}
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400 dark:text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                      {request.destinationCountry || "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge className={statusColors[request.status] || statusColors.NEW}>
                        {request.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Link href={`/admin/trading/quote-requests/${request.id}`}>
                        <Button variant="outline" size="sm">
                          Voir
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
