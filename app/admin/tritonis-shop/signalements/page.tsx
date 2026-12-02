import { Flag } from "lucide-react"
import { listTritonisShopAdminIssues } from "@/app/actions/tritonis-shop-issues-admin"
import { TritonisShopIssueStatusForm } from "@/app/admin/tritonis-shop/_components/TritonisShopIssueStatusForm"
import { shopIssueTopicLabel } from "@/lib/tritonis-shop-issues"

export const dynamic = "force-dynamic"

export default async function TritonisShopIssuesAdminPage() {
  const issues = await listTritonisShopAdminIssues()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Signalements</h1>
        <p className="mt-2 text-sm text-slate-500">{issues.length} problème(s) reçu(s).</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Sujet</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Message</th>
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {issues.map((issue) => (
              <tr key={issue.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                  {issue.createdAt.toLocaleString("fr-CA")}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{shopIssueTopicLabel(issue.topic)}</p>
                  {issue.orderNumber ? (
                    <p className="mt-1 font-mono text-xs text-slate-500">{issue.orderNumber}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  {issue.name}
                  <br />
                  <a href={`mailto:${issue.email}`} className="text-xs hover:text-[#f05a28]">
                    {issue.email}
                  </a>
                  {issue.phone ? (
                    <>
                      <br />
                      <span className="text-xs">{issue.phone}</span>
                    </>
                  ) : null}
                </td>
                <td className="max-w-md px-4 py-3 text-slate-600 dark:text-slate-300">
                  <p className="whitespace-pre-wrap">{issue.message}</p>
                </td>
                <td className="px-4 py-3">
                  <TritonisShopIssueStatusForm id={issue.id} status={issue.status} />
                </td>
              </tr>
            ))}
            {!issues.length ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  <Flag className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  Aucun signalement pour le moment.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
