import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { UserRole, BusinessUnit } from "@prisma/client"
import { Plus, Mail, User as UserIcon, Eye, Pencil } from "lucide-react"
import { createUserAction } from "@/app/actions/rbac"
import { DeleteClientButton } from "./DeleteClientButton"

export default async function AmenClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>
}) {
  await requirePermission("amen:users:read")
  const params = await searchParams

  const where: any = {}
  if (params.search) {
    where.OR = [
      { email: { contains: params.search, mode: "insensitive" } },
      { name: { contains: params.search, mode: "insensitive" } },
    ]
  }

  const clients = await prisma.user.findMany({
    where,
    include: {
      dossiers: {
        where: { businessUnit: BusinessUnit.AMEN },
        select: { id: true, status: true, createdAt: true, currentStep: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
      invoices: {
        where: { businessUnit: BusinessUnit.AMEN },
        select: { id: true, number: true, amount: true, status: true },
        orderBy: { issueDate: "desc" },
        take: 5,
      },
      quotes: {
        where: { businessUnit: BusinessUnit.AMEN },
        select: { id: true, number: true, amount: true, status: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
      _count: {
        select: {
          dossiers: {
            where: { businessUnit: BusinessUnit.AMEN },
          },
          invoices: {
            where: { businessUnit: BusinessUnit.AMEN },
          },
          quotes: {
            where: { businessUnit: BusinessUnit.AMEN },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  const stats = {
    total: clients.length,
    withDossiers: await prisma.user.count({
      where: {
        dossiers: {
          some: {
            businessUnit: BusinessUnit.AMEN,
          },
        },
      },
    }),
  }

  async function createClient(formData: FormData) {
    "use server"
    const email = String(formData.get("email") || "").trim()
    const name = String(formData.get("name") || "").trim()
    const password = String(formData.get("password") || "")
    if (!email || !password) return
    await createUserAction({
      businessUnit: BusinessUnit.AMEN,
      email,
      name: name || undefined,
      password,
      legacyRole: UserRole.CLIENT,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Clients
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des clients AMEN (utilisateurs avec dossiers)
          </p>
        </div>
        <form action={createClient}>
          <div className="flex gap-2">
            <input
              type="email"
              name="email"
              placeholder="Email"
              required
              className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800"
            />
            <input
              type="text"
              name="name"
              placeholder="Nom"
              className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800"
            />
            <input
              type="password"
              name="password"
              placeholder="Mot de passe"
              required
              className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300"
            >
              <Plus className="h-4 w-4" />
              Nouveau client
            </button>
          </div>
        </form>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-4">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Total clients</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.total}</div>
        </div>
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg p-4">
          <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Clients avec dossiers</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.withDossiers}</div>
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Client
                </th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Dossiers
                </th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Factures
                </th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Devis
                </th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {clients.map((client) => (
                <tr
                  key={client.id}
                  className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group"
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-r from-[#3E4E6F] to-[#5A6A8F] flex items-center justify-center text-white font-semibold">
                          {client.name ? client.name.charAt(0).toUpperCase() : client.email.charAt(0).toUpperCase()}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {client.name || "Sans nom"}
                        </div>
                        <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {client.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                      {client._count.dossiers}
                    </div>
                    {client.dossiers.length > 0 && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Dernier: {new Date(client.dossiers[0].createdAt).toLocaleDateString("fr-FR")}
                      </div>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    <div className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                      {client._count.invoices}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="text-sm text-slate-900 dark:text-slate-100 font-medium">
                      {client._count.quotes}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/amen/clients/${client.id}`}>
                        <button
                          className="inline-flex items-center justify-center p-2 text-slate-600 dark:text-slate-400 hover:text-[#3E4E6F] dark:hover:text-[#5A6A8F] hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all duration-200"
                          title="Voir les détails"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </Link>
                      <Link href={`/admin/amen/clients/${client.id}/edit`}>
                        <button
                          className="inline-flex items-center justify-center p-2 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-all duration-200"
                          title="Modifier le client"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </Link>
                      <DeleteClientButton
                        clientId={client.id}
                        clientName={client.name || client.email}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {!clients.length ? (
                <tr>
                  <td className="py-12 text-center text-slate-400 dark:text-slate-500" colSpan={5}>
                    <div className="flex flex-col items-center gap-2">
                      <UserIcon className="h-12 w-12 text-slate-300 dark:text-slate-600" />
                      <p className="text-sm font-medium">Aucun client trouvé</p>
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
