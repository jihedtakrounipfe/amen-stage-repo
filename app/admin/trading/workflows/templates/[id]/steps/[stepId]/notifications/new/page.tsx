import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import Link from "next/link"
import { createNotificationRule } from "@/app/actions/workflow-notifications"
import { NotificationTrigger, NotificationRecipientType } from "@prisma/client"
import { NotificationChannel } from "@/lib/prisma-enums"

export default async function NewNotificationRulePage({
  params,
}: {
  params: Promise<{ id: string; stepId: string }>
}) {
  await requirePermission("trading:ventes:update")
  const { id, stepId } = await params

  const step = await prisma.workflowTemplateStep.findUnique({
    where: { id: stepId },
    include: {
      template: true,
    },
  })

  if (!step) {
    redirect(`/admin/trading/workflows/templates/${id}`)
  }

  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true },
    take: 100, // Limiter pour les performances
  })

  const roles = await prisma.role.findMany({
    select: { key: true, name: true },
  })

  async function createRule(formData: FormData) {
    "use server"
    const trigger = formData.get("trigger") as NotificationTrigger
    const channelsStr = formData.get("channels") as string
    const channels = channelsStr ? (channelsStr.split(",") as NotificationChannel[]) : []
    const subject = formData.get("subject") as string
    const body = formData.get("body") as string
    const delay = formData.get("delay") ? parseInt(formData.get("delay") as string) : undefined

    // Récupérer les destinataires
    const recipients: Array<{
      type: NotificationRecipientType
      userId?: string
      roleKey?: string
      email?: string
    }> = []

    // USER
    const userIds = formData.get("recipientUserIds") as string
    if (userIds) {
      userIds.split(",").forEach((userId) => {
        if (userId) {
          recipients.push({ type: NotificationRecipientType.USER, userId })
        }
      })
    }

    // ROLE
    const roleKeys = formData.get("recipientRoleKeys") as string
    if (roleKeys) {
      roleKeys.split(",").forEach((roleKey) => {
        if (roleKey) {
          recipients.push({ type: NotificationRecipientType.ROLE, roleKey })
        }
      })
    }

    // CLIENT
    if (formData.get("recipientClient") === "on") {
      recipients.push({ type: NotificationRecipientType.CLIENT })
    }

    // ADMIN_TEAM
    if (formData.get("recipientAdminTeam") === "on") {
      recipients.push({ type: NotificationRecipientType.ADMIN_TEAM })
    }

    // EMAIL personnalisé
    const customEmail = formData.get("customEmail") as string
    if (customEmail) {
      recipients.push({ type: NotificationRecipientType.USER, email: customEmail })
    }

    await createNotificationRule(stepId, {
      trigger,
      channels,
      template: { subject, body },
      delay,
      recipients,
    })

    redirect(`/admin/trading/workflows/templates/${id}/steps/${stepId}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Nouvelle règle de notification
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Créez une règle de notification pour l&apos;étape &quot;{step.label}&quot;
          </p>
        </div>
        <Link
          href={`/admin/trading/workflows/templates/${id}/steps/${stepId}`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Annuler
        </Link>
      </div>

      <form action={createRule} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Déclencheur <span className="text-red-500">*</span>
          </label>
          <select
            name="trigger"
            required
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          >
            <option value={NotificationTrigger.STEP_STARTED}>Étape démarrée</option>
            <option value={NotificationTrigger.STEP_COMPLETED}>Étape complétée</option>
            <option value={NotificationTrigger.STEP_OVERDUE}>Étape en retard</option>
            <option value={NotificationTrigger.STEP_BLOCKED}>Étape bloquée</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Canaux <span className="text-red-500">*</span>
          </label>
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="channels"
                value="IN_APP"
                defaultChecked
                className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">Notification in-app</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="channels"
                value="EMAIL"
                className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">Email</span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Délai (heures) - pour STEP_OVERDUE uniquement
          </label>
          <input
            type="number"
            name="delay"
            min={0}
            placeholder="24"
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Nombre d&apos;heures avant d&apos;envoyer la notification (pour les étapes en retard)
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Sujet (pour email) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="subject"
            required
            placeholder="Notification: {stepLabel} pour {saleNumber}"
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Variables disponibles: {"{stepLabel}"}, {"{saleNumber}"}, {"{clientName}"}
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Corps du message <span className="text-red-500">*</span>
          </label>
          <textarea
            name="body"
            required
            rows={6}
            placeholder="L'étape {stepLabel} pour la vente {saleNumber} a été {trigger}."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Variables disponibles: {"{stepLabel}"}, {"{saleNumber}"}, {"{clientName}"}, {"{stepKey}"}
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Destinataires
          </label>
          <div className="space-y-4 border border-slate-200 dark:border-slate-700 rounded-lg p-4">
            <div>
              <label className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  name="recipientClient"
                  className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Client de la vente</span>
              </label>
            </div>

            <div>
              <label className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  name="recipientAdminTeam"
                  className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Équipe admin</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Utilisateurs spécifiques
              </label>
              <select
                name="recipientUserIds"
                multiple
                className="h-32 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name || user.email} ({user.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Rôles
              </label>
              <select
                name="recipientRoleKeys"
                multiple
                className="h-32 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                {roles.map((role) => (
                  <option key={role.key} value={role.key}>
                    {role.name} ({role.key})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Email personnalisé
              </label>
              <input
                type="email"
                name="customEmail"
                placeholder="email@example.com"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
          >
            Créer la règle
          </button>
          <Link
            href={`/admin/trading/workflows/templates/${id}/steps/${stepId}`}
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>
    </div>
  )
}

