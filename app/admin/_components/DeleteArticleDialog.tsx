"use client"

import { Trash2, X } from "lucide-react"
import { useState } from "react"

interface DeleteArticleDialogProps {
  deleteAction: () => void
  articleTitle?: string
}

export function DeleteArticleDialog({ deleteAction, articleTitle }: DeleteArticleDialogProps) {
  const [isOpen, setIsOpen] = useState(false)

  async function handleDelete() {
    await deleteAction()
    setIsOpen(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
      >
        <Trash2 className="h-4 w-4" />
        Supprimer
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          />
          
          {/* Dialog */}
          <div className="relative z-50 w-full max-w-md bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-200 dark:border-slate-700">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Confirmer la suppression</h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="px-6 py-4">
              <p className="text-slate-600 dark:text-slate-300">
                Êtes-vous sûr de vouloir supprimer cet article ?
              </p>
              {articleTitle && (
                <p className="mt-2 font-medium text-slate-900 dark:text-slate-100">
                  &quot;{articleTitle}&quot;
                </p>
              )}
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                Cette action est irréversible.
              </p>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Annuler
              </button>
              <form action={handleDelete} className="inline-block">
                <button
                  type="submit"
                  className="inline-flex items-center px-4 py-2 text-sm font-medium bg-red-600 hover:bg-red-700 dark:hover:bg-red-800 text-white rounded-lg transition-colors"
                >
                  Supprimer
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

