"use client"

import { useState } from "react"
import { RefreshCw, Play, Eye, AlertCircle, CheckCircle2, XCircle, Info, FolderSync } from "lucide-react"
import { syncBlobToBdd } from "@/app/actions/sync-blob-to-bdd"
import { syncAllFoldersToBlob } from "@/app/actions/folder"
import { toast } from "sonner"

type SyncMode = "dry-run" | "execute"
type OrphanAction = "ignore" | "create" | "delete"

export function SyncPanel() {
  const [prefix, setPrefix] = useState<string>("")
  const [mode, setMode] = useState<SyncMode>("dry-run")
  const [orphanAction, setOrphanAction] = useState<OrphanAction>("ignore")
  const [syncing, setSyncing] = useState(false)
  const [syncingFolders, setSyncingFolders] = useState(false)
  const [folderReport, setFolderReport] = useState<{
    total: number
    synced: number
    failed: number
    errors: Array<{ folderId: string; name: string; error: string }>
  } | null>(null)
  const [report, setReport] = useState<{
    total: number
    created: number
    updated: number
    ignored: number
    errors: number
    details: Array<{
      pathname: string
      url: string
      status: "created" | "updated" | "ignored" | "error"
      message?: string
    }>
  } | null>(null)

  const handleSync = async () => {
    setSyncing(true)
    setReport(null)

    try {
      const result = await syncBlobToBdd({
        prefix: prefix || undefined,
        mode,
        orphanAction,
      })

      if (result.error) {
        toast.error(result.error)
      } else if (result.report) {
        setReport(result.report)
        toast.success(
          `Synchronisation terminÃ©e: ${result.report.created} crÃ©Ã©s, ${result.report.updated} mis Ã  jour, ${result.report.ignored} ignorÃ©s`
        )
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la synchronisation")
    } finally {
      setSyncing(false)
    }
  }

  const handleSyncFolders = async () => {
    setSyncingFolders(true)
    setFolderReport(null)

    try {
      const result = await syncAllFoldersToBlob()

      if (result.success) {
        toast.success(
          `Synchronisation terminÃ©e: ${result.synced}/${result.total} dossiers synchronisÃ©s`
        )
      } else {
        toast.warning(
          `Synchronisation partielle: ${result.synced}/${result.total} dossiers synchronisÃ©s, ${result.failed} erreurs`
        )
      }
      setFolderReport(result)
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la synchronisation des dossiers")
    } finally {
      setSyncingFolders(false)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "created":
        return <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
      case "updated":
        return <RefreshCw className="h-4 w-4 text-blue-600 dark:text-blue-400" />
      case "ignored":
        return <Info className="h-4 w-4 text-slate-400 dark:text-slate-500" />
      case "error":
        return <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
      default:
        return null
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "created":
        return "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800"
      case "updated":
        return "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800"
      case "ignored":
        return "bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-600"
      case "error":
        return "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800"
      default:
        return ""
    }
  }

  return (
    <div className="space-y-6">
      {/* Synchronisation BDD â†’ Blob (Dossiers) */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Synchronisation BDD â†’ Blob (Dossiers)
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Synchronise tous les dossiers de la base de donnÃ©es vers Blob Storage en crÃ©ant les marqueurs .folder
        </p>
        <button
          onClick={handleSyncFolders}
          disabled={syncingFolders}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {syncingFolders ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              Synchronisation en cours...
            </>
          ) : (
            <>
              <FolderSync className="h-4 w-4" />
              Synchroniser tous les dossiers vers Blob
            </>
          )}
        </button>

        {/* Rapport de synchronisation des dossiers */}
        {folderReport && (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-700">
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{folderReport.total}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Total</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">{folderReport.synced}</div>
                <div className="text-xs text-green-600 dark:text-green-400">SynchronisÃ©s</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">{folderReport.failed}</div>
                <div className="text-xs text-red-600 dark:text-red-400">Erreurs</div>
              </div>
            </div>

            {/* Liste des erreurs */}
            {folderReport.errors.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Erreurs:</p>
                {folderReport.errors.map((error, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 p-2 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
                  >
                    <XCircle className="h-4 w-4" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{error.name}</p>
                      <p className="text-xs opacity-75">{error.error}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Formulaire de synchronisation Blob â†’ BDD */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          ParamÃ¨tres de synchronisation
        </h2>

        <div className="space-y-4">
          {/* PrÃ©fixe Blob */}
          <div>
            <label htmlFor="prefix" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              PrÃ©fixe Blob (optionnel)
            </label>
            <input
              type="text"
              id="prefix"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="Ex: company/, private/, company/folder1/"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amen-primary focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-amen-primary-light dark:focus:ring-[rgba(62,78,111,0.2)]"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Laissez vide pour synchroniser tous les fichiers
            </p>
          </div>

          {/* Mode */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Mode
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  value="dry-run"
                  checked={mode === "dry-run"}
                  onChange={(e) => setMode(e.target.value as SyncMode)}
                  className="form-radio h-4 w-4 text-amen-primary focus:ring-amen-primary"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">Simulation (dry-run)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  value="execute"
                  checked={mode === "execute"}
                  onChange={(e) => setMode(e.target.value as SyncMode)}
                  className="form-radio h-4 w-4 text-amen-primary focus:ring-amen-primary"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">ExÃ©cution rÃ©elle</span>
              </label>
            </div>
          </div>

          {/* Action sur orphelins */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Action sur fichiers orphelins (fichiers Blob sans document BDD)
            </label>
            <select
              value={orphanAction}
              onChange={(e) => setOrphanAction(e.target.value as OrphanAction)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 focus:border-amen-primary focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-amen-primary-light dark:focus:ring-[rgba(62,78,111,0.2)]"
            >
              <option value="ignore">Ignorer</option>
              <option value="create">CrÃ©er en BDD</option>
              <option value="delete">Supprimer (non implÃ©mentÃ©)</option>
            </select>
          </div>

          {/* Bouton de synchronisation */}
          <button
            onClick={handleSync}
            disabled={syncing}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {syncing ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Synchronisation en cours...
              </>
            ) : (
              <>
                {mode === "dry-run" ? <Eye className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {mode === "dry-run" ? "Simuler la synchronisation" : "ExÃ©cuter la synchronisation"}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Rapport de synchronisation */}
      {report && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Rapport de synchronisation
          </h2>

          {/* Statistiques */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-700">
              <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{report.total}</div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Total</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">{report.created}</div>
              <div className="text-xs text-green-600 dark:text-green-400">CrÃ©Ã©s</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{report.updated}</div>
              <div className="text-xs text-blue-600 dark:text-blue-400">Mis Ã  jour</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-slate-50 dark:bg-slate-700">
              <div className="text-2xl font-bold text-slate-600 dark:text-slate-400">{report.ignored}</div>
              <div className="text-xs text-slate-600 dark:text-slate-400">IgnorÃ©s</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-red-50 dark:bg-red-900/20">
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">{report.errors}</div>
              <div className="text-xs text-red-600 dark:text-red-400">Erreurs</div>
            </div>
          </div>

          {/* DÃ©tails */}
          {report.details.length > 0 && (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {report.details.map((detail, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-3 p-3 rounded-lg border ${getStatusColor(detail.status)}`}
                >
                  {getStatusIcon(detail.status)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{detail.pathname}</p>
                    {detail.message && (
                      <p className="text-xs opacity-75 mt-0.5">{detail.message}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}


