import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, ComplianceType, ComplianceStatus } from "@prisma/client"
import { Plus, CheckCircle2, XCircle, Clock, AlertCircle } from "lucide-react"

export default async function CompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string }>
}) {
  await requirePermission("trading:compliance:read")

  const params = await searchParams
  const where: any = { businessUnit: BusinessUnit.TRADING }

  if (params.type) {
    where.recordType = params.type as ComplianceType
  }
  if (params.status) {
    where.status = params.status as ComplianceStatus
  }

  const records = await prisma.complianceRecord.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  const stats = {
    total: await prisma.complianceRecord.count({ where: { businessUnit: BusinessUnit.TRADING } }),
    compliant: await prisma.complianceRecord.count({
      where: { businessUnit: BusinessUnit.TRADING, status: ComplianceStatus.COMPLIANT },
    }),
    nonCompliant: await prisma.complianceRecord.count({
      where: { businessUnit: BusinessUnit.TRADING, status: ComplianceStatus.NON_COMPLIANT },
    }),
    pending: await prisma.complianceRecord.count({
      where: { businessUnit: BusinessUnit.TRADING, status: ComplianceStatus.PENDING },
    }),
  }

  const getStatusIcon = (status: ComplianceStatus) => {
    switch (status) {
      case ComplianceStatus.COMPLIANT:
        return <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
      case ComplianceStatus.NON_COMPLIANT:
        return <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
      case ComplianceStatus.UNDER_REVIEW:
        return <Clock className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
      default:
        return <AlertCircle className="h-4 w-4 text-gray-600 dark:text-gray-400" />
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Conformité Dubai
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Suivi de la conformité réglementaire Dubai Free Zone
          </p>
        </div>
        <Link href="/admin/trading/compliance/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouveau dossier
          </button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Total dossiers</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.total}</div>
        </div>
        <div className="p-4 rounded-lg border border-green-200 dark:border-green-700 bg-green-50 dark:bg-green-900/20">
          <div className="text-sm font-medium text-green-600 dark:text-green-400">Conformes</div>
          <div className="text-2xl font-bold text-green-900 dark:text-green-100">{stats.compliant}</div>
        </div>
        <div className="p-4 rounded-lg border border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/20">
          <div className="text-sm font-medium text-red-600 dark:text-red-400">Non conformes</div>
          <div className="text-2xl font-bold text-red-900 dark:text-red-100">{stats.nonCompliant}</div>
        </div>
        <div className="p-4 rounded-lg border border-yellow-200 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20">
          <div className="text-sm font-medium text-yellow-600 dark:text-yellow-400">En attente</div>
          <div className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">{stats.pending}</div>
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Entité
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {records.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                      {record.recordType}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-slate-900 dark:text-slate-100">
                      {record.entityType} #{record.entityId.slice(0, 8)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(record.status)}
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          record.status === ComplianceStatus.COMPLIANT
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                            : record.status === ComplianceStatus.NON_COMPLIANT
                            ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                            : record.status === ComplianceStatus.UNDER_REVIEW
                            ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                            : "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
                        }`}
                      >
                        {record.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 dark:text-slate-400">
                    {new Date(record.createdAt).toLocaleDateString("fr-FR")}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <Link
                      href={`/admin/trading/compliance/${record.id}`}
                      className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
                    >
                      Voir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {records.length === 0 && (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400">Aucun dossier de conformité trouvé</p>
          </div>
        )}
      </div>
    </div>
  )
}


