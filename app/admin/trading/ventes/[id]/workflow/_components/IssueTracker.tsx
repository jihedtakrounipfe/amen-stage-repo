"use client"

import { useState } from "react"
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react"
import { IssueType, IssueSeverity, IssueStatus } from "@prisma/client"
import Link from "next/link"

interface Issue {
  id: string
  type: IssueType
  severity: IssueSeverity
  status: IssueStatus
  title: string
  description: string
  step: string
  createdAt: Date | string
  resolvedAt?: Date | string
  resolution?: string
}

interface IssueTrackerProps {
  workflowId: string
  issues: Issue[]
  saleId: string
}

const severityColors: Record<IssueSeverity, string> = {
  LOW: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  MEDIUM: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  HIGH: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  CRITICAL: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
}

const statusIcons: Record<IssueStatus, typeof AlertTriangle> = {
  OPEN: AlertTriangle,
  IN_PROGRESS: Clock,
  RESOLVED: CheckCircle2,
  CLOSED: XCircle,
}

const typeLabels: Record<IssueType, string> = {
  DELAY: "Retard",
  MISSING_DOCUMENT: "Document manquant",
  INCORRECT_DOCUMENT: "Document incorrect",
  QUALITY_ISSUE: "Problème de qualité",
  CUSTOMS_BLOCK: "Blocage douanier",
  TRANSPORT_ISSUE: "Problème de transport",
  OTHER: "Autre",
}

export function IssueTracker({ workflowId, issues, saleId }: IssueTrackerProps) {
  const [filter, setFilter] = useState<"all" | "open" | "resolved">("all")

  const filteredIssues =
    filter === "all"
      ? issues
      : filter === "open"
        ? issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS")
        : issues.filter((i) => i.status === "RESOLVED" || i.status === "CLOSED")

  const openIssues = issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS")
  const criticalIssues = openIssues.filter((i) => i.severity === "CRITICAL")

  return (
    <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Problèmes</h2>
          {criticalIssues.length > 0 && (
            <span className="px-2 py-1 text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 rounded-full">
              {criticalIssues.length} critique{criticalIssues.length > 1 ? "s" : ""}
            </span>
          )}
          {openIssues.length > 0 && (
            <span className="px-2 py-1 text-xs font-semibold bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 rounded-full">
              {openIssues.length} ouvert{openIssues.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <Link
          href={`/admin/trading/ventes/${saleId}/workflow/issues/new`}
          className="px-3 py-1.5 text-sm font-medium bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg"
        >
          Nouveau problème
        </Link>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setFilter("all")}
          className={`px-3 py-1 text-xs font-medium rounded ${
            filter === "all"
              ? "bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]"
              : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400"
          }`}
        >
          Tous ({issues.length})
        </button>
        <button
          onClick={() => setFilter("open")}
          className={`px-3 py-1 text-xs font-medium rounded ${
            filter === "open"
              ? "bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]"
              : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400"
          }`}
        >
          Ouverts ({openIssues.length})
        </button>
        <button
          onClick={() => setFilter("resolved")}
          className={`px-3 py-1 text-xs font-medium rounded ${
            filter === "resolved"
              ? "bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]"
              : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400"
          }`}
        >
          Résolus ({issues.length - openIssues.length})
        </button>
      </div>

      <div className="space-y-3">
        {filteredIssues.length > 0 ? (
          filteredIssues.map((issue) => {
            const StatusIcon = statusIcons[issue.status]

            return (
              <div
                key={issue.id}
                className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <StatusIcon
                        className={`h-4 w-4 ${
                          issue.status === "OPEN" || issue.status === "IN_PROGRESS"
                            ? "text-orange-500"
                            : "text-green-500"
                        }`}
                      />
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {issue.title}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded ${severityColors[issue.severity]}`}
                      >
                        {issue.severity}
                      </span>
                      <span className="px-2 py-0.5 text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded">
                        {typeLabels[issue.type]}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">{issue.description}</p>
                    <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span>Étape: {issue.step}</span>
                      <span>
                        Créé:{" "}
                        {issue.createdAt instanceof Date
                          ? issue.createdAt.toLocaleDateString("fr-FR")
                          : new Date(issue.createdAt).toLocaleDateString("fr-FR")}
                      </span>
                      {issue.resolvedAt && (
                        <span>
                          Résolu:{" "}
                          {issue.resolvedAt instanceof Date
                            ? issue.resolvedAt.toLocaleDateString("fr-FR")
                            : new Date(issue.resolvedAt).toLocaleDateString("fr-FR")}
                        </span>
                      )}
                    </div>
                    {issue.resolution && (
                      <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/20 rounded text-xs text-slate-700 dark:text-slate-300">
                        <strong>Résolution:</strong> {issue.resolution}
                      </div>
                    )}
                  </div>
                  <Link
                    href={`/admin/trading/ventes/${saleId}/workflow/issues/${issue.id}`}
                    className="ml-4 px-3 py-1 text-xs font-medium text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
                  >
                    Voir
                  </Link>
                </div>
              </div>
            )
          })
        ) : (
          <div className="text-center py-8 text-slate-500 dark:text-slate-400">
            <p>Aucun problème {filter === "open" ? "ouvert" : filter === "resolved" ? "résolu" : ""}</p>
          </div>
        )}
      </div>
    </div>
  )
}

