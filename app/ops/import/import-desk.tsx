"use client"

import { useState } from "react"
import type { ImportKind } from "@/lib/ops/import-spec"
import type { ImportLine, ImportReport } from "@/lib/ops/import-run"

const ACTION_LABEL: Record<ImportLine["action"], { text: string; tone: string }> = {
  create: { text: "Nouveau", tone: "bg-emerald-50 text-emerald-700" },
  update: { text: "Mis à jour", tone: "bg-sky-50 text-sky-700" },
  skip: { text: "Ignoré", tone: "bg-slate-100 text-slate-600" },
  error: { text: "Erreur", tone: "bg-rose-50 text-rose-700" },
}

export function ImportDesk({ kind, templateUrl }: { kind: ImportKind; templateUrl: string }) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)
  const [done, setDone] = useState(false)
  const [onlyErrors, setOnlyErrors] = useState(false)

  async function send(mode: "preview" | "commit") {
    if (!file) return
    setBusy(mode)
    setError(null)
    try {
      const body = new FormData()
      body.set("kind", kind)
      body.set("mode", mode)
      body.set("file", file)
      const response = await fetch("/api/ops/import", { method: "POST", body })
      const data = (await response.json().catch(() => ({ ok: false, error: "Réponse illisible" }))) as {
        ok: boolean
        error?: string
        report?: ImportReport
        committed?: boolean
      }
      if (!data.ok || !data.report) throw new Error(data.error || "Import refusé")
      setReport(data.report)
      setDone(Boolean(data.committed))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import refusé")
    } finally {
      setBusy(null)
    }
  }

  const lines = report ? (onlyErrors ? report.lines.filter((line) => line.action === "error") : report.lines) : []
  const writable = report ? report.created + report.updated : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <a
          href={templateUrl}
          className="inline-flex items-center rounded-lg bg-white px-3 py-2 text-sm font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50"
        >
          Télécharger le modèle Excel
        </a>
        <span className="text-xs text-slate-500">ou utilisez votre propre fichier .xlsx / .csv</span>
      </div>

      <label className="block rounded-xl border-2 border-dashed border-slate-200 p-4 text-center hover:border-violet-300">
        <input
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-violet-700"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null)
            setReport(null)
            setDone(false)
            setError(null)
          }}
        />
        <p className="mt-2 text-xs text-slate-500">Première feuille, en-têtes sur la première ligne. 5 000 lignes et 5 Mo au maximum.</p>
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!file || busy !== null}
          onClick={() => send("preview")}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy === "preview" ? "Contrôle…" : "1. Contrôler le fichier"}
        </button>
        <button
          type="button"
          disabled={!file || !report || done || writable === 0 || busy !== null || (report?.missing.length ?? 0) > 0}
          onClick={() => send("commit")}
          className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy === "commit" ? "Enregistrement…" : `2. Importer ${writable} ligne(s)`}
        </button>
      </div>

      {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      {report ? (
        <div className="space-y-3">
          {report.missing.length ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              Colonnes obligatoires introuvables : {report.missing.join(", ")}. Corrigez les en-têtes puis recontrôlez.
            </p>
          ) : (
            <>
              <p className={`rounded-lg px-3 py-2 text-sm ${done ? "bg-emerald-50 text-emerald-800" : "bg-slate-50 text-slate-700"}`}>
                {done ? "Import terminé : " : "Contrôle : "}
                <b>{report.created}</b> nouveau(x), <b>{report.updated}</b> mis à jour, <b>{report.skipped}</b> ignoré(s),{" "}
                <b className={report.errors ? "text-rose-700" : ""}>{report.errors}</b> erreur(s)
                {!done && report.errors ? " — les lignes en erreur ne seront pas importées." : ""}
              </p>
              {report.errors ? (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)} className="h-4 w-4 accent-violet-600" />
                  Afficher seulement les erreurs
                </label>
              ) : null}
              <div className="max-h-[28rem] overflow-auto rounded-xl ring-1 ring-slate-200">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Ligne</th>
                      <th className="px-3 py-2">Statut</th>
                      <th className="px-3 py-2">Élément</th>
                      <th className="px-3 py-2">Remarque</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lines.slice(0, 1000).map((line) => (
                      <tr key={line.line}>
                        <td className="px-3 py-2 tabular-nums text-slate-500">{line.line}</td>
                        <td className="px-3 py-2">
                          <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_LABEL[line.action].tone}`}>
                            {ACTION_LABEL[line.action].text}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-800">{line.label}</td>
                        <td className="px-3 py-2 text-xs text-slate-500">{line.messages.join(" · ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {lines.length > 1000 ? <p className="text-xs text-slate-500">1 000 premières lignes affichées.</p> : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
