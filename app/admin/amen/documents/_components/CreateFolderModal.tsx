"use client"

import { useState } from "react"
import { X, Folder, Lock, Building2, Info } from "lucide-react"
import { FolderVisibility, BusinessUnit } from "@prisma/client"
import { createFolder } from "@/app/actions/folder"

interface CreateFolderModalProps {
  parentId?: string | null
  defaultVisibility?: FolderVisibility
  onClose: () => void
}

export function CreateFolderModal({ parentId, defaultVisibility = FolderVisibility.COMPANY, onClose }: CreateFolderModalProps) {
  const [name, setName] = useState("")
  const [visibility, setVisibility] = useState<FolderVisibility>(defaultVisibility)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim()) {
      setError("Le nom du dossier est requis")
      return
    }

    setLoading(true)
    try {
      const result = await createFolder({
        name: name.trim(),
        parentId: parentId || null,
        visibility,
        businessUnit: BusinessUnit.AMEN,
      })

      if (result.success) {
        onClose()
      } else {
        setError(result.error || "Erreur lors de la crÃ©ation du dossier")
      }
    } catch (err: any) {
      setError(err.message || "Erreur inattendue")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Nouveau dossier</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Nom du dossier <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Documents 2024"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              VisibilitÃ© <span className="text-red-500">*</span>
            </label>
            <div className="space-y-2">
              <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                <input
                  type="radio"
                  name="visibility"
                  value={FolderVisibility.COMPANY}
                  checked={visibility === FolderVisibility.COMPANY}
                  onChange={() => setVisibility(FolderVisibility.COMPANY)}
                  className="form-radio h-4 w-4 text-amen-primary focus:ring-amen-primary"
                />
                <div className="flex items-center gap-2 flex-1">
                  <Building2 className="h-4 w-4 text-blue-500" />
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Entreprise</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Visible par tous les utilisateurs
                    </div>
                  </div>
                </div>
              </label>
              <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                <input
                  type="radio"
                  name="visibility"
                  value={FolderVisibility.PRIVATE}
                  checked={visibility === FolderVisibility.PRIVATE}
                  onChange={() => setVisibility(FolderVisibility.PRIVATE)}
                  className="form-radio h-4 w-4 text-amen-primary focus:ring-amen-primary"
                />
                <div className="flex items-center gap-2 flex-1">
                  <Lock className="h-4 w-4 text-amber-500" />
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Privé</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Visible uniquement par vous
                    </div>
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "CrÃ©ation..." : "CrÃ©er"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

