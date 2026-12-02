"use client"

import { useState, useEffect, useCallback } from "react"
import { X, Trash2, Link as LinkIcon, User, Eye, Download, Edit, Calendar, Lock } from "lucide-react"
import { SharePermission } from "@prisma/client"
import { getDocumentShares, updateDocumentShare, deleteDocumentShare } from "@/app/actions/document-share"

interface ShareSettingsProps {
  documentId: string
  onClose: () => void
}

export function ShareSettings({ documentId, onClose }: ShareSettingsProps) {
  const [shares, setShares] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingShareId, setEditingShareId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<{
    password?: string
    expiresInDays?: number | null
    downloadLimit?: number | null
    permission?: SharePermission
  }>({})

  const loadShares = useCallback(async () => {
    try {
      setLoading(true)
      const result = await getDocumentShares(documentId)
      if (result.success && result.shares) {
        setShares(result.shares)
      } else if (result.error) {
        setError(result.error)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors du chargement")
    } finally {
      setLoading(false)
    }
  }, [documentId])

  useEffect(() => {
    loadShares()
  }, [loadShares])

  const handleDelete = async (shareId: string) => {
    if (!confirm("ÃŠtes-vous sÃ»r de vouloir supprimer ce partage ?")) {
      return
    }

    try {
      const result = await deleteDocumentShare(shareId)
      if (result.error) {
        setError(result.error)
      } else {
        await loadShares()
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la suppression")
    }
  }

  const handleStartEdit = (share: any) => {
    setEditingShareId(share.id)
    setEditForm({
      password: "",
      expiresInDays: share.expiresAt
        ? Math.ceil((new Date(share.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null,
      downloadLimit: share.downloadLimit,
      permission: share.permission,
    })
  }

  const handleSaveEdit = async (shareId: string) => {
    try {
      const expiresAt = editForm.expiresInDays
        ? new Date(Date.now() + editForm.expiresInDays * 24 * 60 * 60 * 1000)
        : null

      const result = await updateDocumentShare(shareId, {
        password: editForm.password || null,
        expiresAt,
        downloadLimit: editForm.downloadLimit,
        permission: editForm.permission,
      })

      if (result.error) {
        setError(result.error)
      } else {
        setEditingShareId(null)
        setEditForm({})
        await loadShares()
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la mise Ã  jour")
    }
  }

  const handleCancelEdit = () => {
    setEditingShareId(null)
    setEditForm({})
  }

  const getPermissionIcon = (permission: SharePermission) => {
    switch (permission) {
      case SharePermission.VIEW:
        return <Eye className="h-4 w-4" />
      case SharePermission.DOWNLOAD:
        return <Download className="h-4 w-4" />
      case SharePermission.EDIT:
        return <Edit className="h-4 w-4" />
    }
  }

  const getPermissionLabel = (permission: SharePermission) => {
    switch (permission) {
      case SharePermission.VIEW:
        return "Lecture seule"
      case SharePermission.DOWNLOAD:
        return "Lecture + TÃ©lÃ©chargement"
      case SharePermission.EDIT:
        return "Modification"
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70">
      <div className="relative w-full max-w-2xl mx-4 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            ParamÃ¨tres de partage
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="text-center py-8 text-slate-500 dark:text-slate-400">
              Chargement...
            </div>
          ) : shares.length === 0 ? (
            <div className="text-center py-8 text-slate-500 dark:text-slate-400">
              Aucun partage actif
            </div>
          ) : (
            <div className="space-y-4">
              {shares.map((share) => (
                <div
                  key={share.id}
                  className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600"
                >
                  {editingShareId === share.id ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                          Nouveau mot de passe (laisser vide pour ne pas changer)
                        </label>
                        <input
                          type="password"
                          value={editForm.password || ""}
                          onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                          placeholder="Nouveau mot de passe"
                          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                          Expiration (jours)
                        </label>
                        <input
                          type="number"
                          value={editForm.expiresInDays || ""}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              expiresInDays: e.target.value ? parseInt(e.target.value) : null,
                            })
                          }
                          placeholder="Nombre de jours"
                          min="1"
                          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                          Limite de tÃ©lÃ©chargements
                        </label>
                        <input
                          type="number"
                          value={editForm.downloadLimit || ""}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              downloadLimit: e.target.value ? parseInt(e.target.value) : null,
                            })
                          }
                          placeholder="Nombre maximum"
                          min="1"
                          className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>

                      {!share.isPublic && (
                        <div>
                          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                            Permission
                          </label>
                          <select
                            value={editForm.permission || SharePermission.VIEW}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                permission: e.target.value as SharePermission,
                              })
                            }
                            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                          >
                            <option value={SharePermission.VIEW}>Lecture seule</option>
                            <option value={SharePermission.DOWNLOAD}>
                              Lecture + TÃ©lÃ©chargement
                            </option>
                            <option value={SharePermission.EDIT}>Modification</option>
                          </select>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveEdit(share.id)}
                          className="flex-1 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors"
                        >
                          Enregistrer
                        </button>
                        <button
                          onClick={handleCancelEdit}
                          className="flex-1 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            {share.isPublic ? (
                              <>
                                <LinkIcon className="h-4 w-4 text-slate-500" />
                                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                  Lien public
                                </span>
                                {share.password && (
                                  <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                                    <Lock className="h-3 w-3" />
                                    ProtÃ©gÃ©
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <User className="h-4 w-4 text-slate-500" />
                                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                  {share.sharedWith?.name || share.sharedWith?.email || "Utilisateur"}
                                </span>
                                <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                                  {getPermissionIcon(share.permission)}
                                  {getPermissionLabel(share.permission)}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                            <p>
                              CrÃ©Ã© le {new Date(share.createdAt).toLocaleDateString("fr-FR", {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                            {share.expiresAt && (
                              <p className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                Expire le{" "}
                                {new Date(share.expiresAt).toLocaleDateString("fr-FR", {
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                })}
                              </p>
                            )}
                            {share.downloadLimit && (
                              <p>
                                {share.downloadCount}/{share.downloadLimit} tÃ©lÃ©chargements
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleStartEdit(share)}
                            className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(share.id)}
                            className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-200 dark:border-slate-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}

