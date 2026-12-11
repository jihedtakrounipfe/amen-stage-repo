"use client"

import { useState } from "react"
import { Lock, Download, Eye, Calendar, AlertCircle, FileText, Image as ImageIcon } from "lucide-react"
import { useRouter } from "next/navigation"

interface ShareDocumentViewProps {
  share: any
  requiresPassword: boolean
  error?: string
}

export function ShareDocumentView({ share, requiresPassword, error: initialError }: ShareDocumentViewProps) {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(initialError || null)
  const [loading, setLoading] = useState(false)

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const response = await fetch(`/api/share/${share.publicToken}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password, purpose: "unlock" }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "Accès refusé")
      setLoading(false)
      return
    }
    router.replace(`/share/${share.publicToken}`)
    router.refresh()
  }

  const handleDownload = async () => {
    try {
      // Incrémenter le compteur et télécharger
      const response = await fetch(`/api/share/${share.publicToken}/download`, {
        method: "POST",
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = share.document.name
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        const data = await response.json()
        setError(data.error || "Erreur lors du téléchargement")
      }
    } catch {
      setError("Accès refusé")
    }
  }

  const isImage = share.document.mimeType?.startsWith("image/")
  const isExpired = share.expiresAt && new Date(share.expiresAt) < new Date()
  const isLimitReached = share.downloadLimit && share.downloadCount >= share.downloadLimit

  if (requiresPassword) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-[rgba(62,78,111,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-full mb-4">
              <Lock className="h-8 w-8 text-[#3E4E6F] dark:text-[#5A6A8F]" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
              Document protégé
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Ce document est protégé par un mot de passe
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Entrez le mot de passe"
                required
                className="w-full h-12 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !password}
              className="w-full h-12 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3E4E6F] hover:bg-[#2E3A5F] dark:bg-[#5A6A8F] dark:hover:bg-[#4A5A7F] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Vérification..." : "Accéder au document"}
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (isExpired || isLimitReached || error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full mb-4">
            <AlertCircle className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Accès refusé
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {error ||
              (isExpired ? "Ce lien de partage a expiré." : "La limite de téléchargements a été atteinte.")}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-8">
          {/* Header */}
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              {isImage ? (
                <ImageIcon className="h-6 w-6 text-[#3E4E6F] dark:text-[#5A6A8F]" />
              ) : (
                <FileText className="h-6 w-6 text-[#3E4E6F] dark:text-[#5A6A8F]" />
              )}
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {share.document.name}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
              {share.expiresAt && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  <span>Expire le {new Date(share.expiresAt).toLocaleDateString("fr-FR")}</span>
                </div>
              )}
              {share.downloadLimit && (
                <div className="flex items-center gap-1">
                  <Download className="h-4 w-4" />
                  <span>
                    {share.downloadCount}/{share.downloadLimit} téléchargements
                  </span>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Preview */}
          <div className="mb-6">
            {isImage ? (
              <div className="relative w-full h-[500px] bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden">
                {/* L'aperçu passe par la route autorisée : next/image n'accepte pas cette URL dynamique. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/share/${share.publicToken}/download`}
                  alt={share.document.name}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="w-full h-[500px] bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <FileText className="h-16 w-16 text-slate-400 dark:text-slate-500 mx-auto mb-4" />
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Aperçu non disponible pour ce type de fichier
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-center gap-4">
            <a
              href={`/api/share/${share.publicToken}/download`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
            >
              <Eye className="h-4 w-4" />
              Ouvrir dans un nouvel onglet
            </a>
            <button
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#3E4E6F] hover:bg-[#2E3A5F] dark:bg-[#5A6A8F] dark:hover:bg-[#4A5A7F] rounded-lg transition-colors"
            >
              <Download className="h-4 w-4" />
              Télécharger
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}



