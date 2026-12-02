"use client"

import { useState, useEffect, useCallback } from "react"
import { X, Share2, User, Link as LinkIcon, Copy, Check, Mail, Lock, Calendar, Download, Eye, Edit, AlertCircle } from "lucide-react"
import { SharePermission } from "@prisma/client"
import { createDocumentShare, getDocumentShares, updateDocumentShare, deleteDocumentShare } from "@/app/actions/document-share"
import { sendDocumentCopy } from "@/app/actions/document-email"
import { useRouter } from "next/navigation"

interface DocumentShareModalProps {
  documentId: string
  documentName: string
  onClose: () => void
}

type ShareTab = "user" | "public" | "email"

export function DocumentShareModal({ documentId, documentName, onClose }: DocumentShareModalProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<ShareTab>("public")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Ã‰tat pour partage avec utilisateur
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [userPermission, setUserPermission] = useState<SharePermission>(SharePermission.VIEW)
  const [users, setUsers] = useState<Array<{ id: string; email: string; name: string | null }>>([])

  // Ã‰tat pour lien public
  const [isPublic, setIsPublic] = useState(false)
  const [publicPassword, setPublicPassword] = useState("")
  const [publicExpiresInDays, setPublicExpiresInDays] = useState<number | null>(null)
  const [publicDownloadLimit, setPublicDownloadLimit] = useState<number | null>(null)
  const [publicUrl, setPublicUrl] = useState<string | null>(null)

  // Ã‰tat pour email
  const [recipientEmail, setRecipientEmail] = useState("")
  const [recipientName, setRecipientName] = useState("")
  const [emailMessage, setEmailMessage] = useState("")
  const [createEmailShareLink, setCreateEmailShareLink] = useState(true)
  const [emailShareExpiresInDays, setEmailShareExpiresInDays] = useState(7)

  // Liste des partages existants
  const [existingShares, setExistingShares] = useState<any[]>([])

  const loadUsers = useCallback(async () => {
    try {
      const response = await fetch("/api/trading/users")
      if (response.ok) {
        const data = await response.json()
        setUsers(data.users || [])
      }
    } catch (error) {
      console.error("Error loading users:", error)
    }
  }, [])

  const loadExistingShares = useCallback(async () => {
    try {
      const result = await getDocumentShares(documentId)
      if (result.success && result.shares) {
        setExistingShares(result.shares)
      }
    } catch (error) {
      console.error("Error loading shares:", error)
    }
  }, [documentId])

  useEffect(() => {
    loadExistingShares()
    loadUsers()
  }, [loadExistingShares, loadUsers])

  const handleCreateUserShare = async () => {
    if (!selectedUserId) {
      setError("Veuillez sÃ©lectionner un utilisateur")
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await createDocumentShare({
        documentId,
        sharedWithId: selectedUserId,
        permission: userPermission,
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess("Document partagÃ© avec succÃ¨s")
        await loadExistingShares()
        setTimeout(() => {
          setSuccess(null)
          setSelectedUserId("")
        }, 2000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors du partage")
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePublicShare = async () => {
    setLoading(true)
    setError(null)

    try {
      const expiresAt = publicExpiresInDays
        ? new Date(Date.now() + publicExpiresInDays * 24 * 60 * 60 * 1000)
        : undefined

      const result = await createDocumentShare({
        documentId,
        isPublic: true,
        password: publicPassword || undefined,
        expiresAt,
        downloadLimit: publicDownloadLimit || undefined,
      })

      if (result.error) {
        setError(result.error)
      } else {
        const baseUrl = window.location.origin
        const fullUrl = `${baseUrl}${result.publicUrl}`
        setPublicUrl(fullUrl)
        setSuccess("Lien public crÃ©Ã© avec succÃ¨s")
        await loadExistingShares()
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la crÃ©ation du lien")
    } finally {
      setLoading(false)
    }
  }

  const handleCopyLink = () => {
    if (publicUrl) {
      navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleSendEmail = async () => {
    if (!recipientEmail) {
      setError("Veuillez saisir une adresse email")
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await sendDocumentCopy({
        documentId,
        recipientEmail,
        recipientName: recipientName || undefined,
        message: emailMessage || undefined,
        createShareLink: createEmailShareLink,
        shareExpiresInDays: createEmailShareLink ? emailShareExpiresInDays : undefined,
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess("Document envoyÃ© par email avec succÃ¨s")
        setTimeout(() => {
          setSuccess(null)
          setRecipientEmail("")
          setRecipientName("")
          setEmailMessage("")
        }, 2000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'envoi")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteShare = async (shareId: string) => {
    if (!confirm("ÃŠtes-vous sÃ»r de vouloir supprimer ce partage ?")) {
      return
    }

    try {
      const result = await deleteDocumentShare(shareId)
      if (result.error) {
        setError(result.error)
      } else {
        setSuccess("Partage supprimÃ©")
        await loadExistingShares()
        setTimeout(() => setSuccess(null), 2000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la suppression")
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70">
      <div className="relative w-full max-w-3xl mx-4 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-lg">
              <Share2 className="h-5 w-5 text-amen-primary dark:text-amen-primary-light" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Partager le document
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {documentName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-slate-200 dark:border-slate-700">
          <nav className="flex space-x-1 px-6" aria-label="Tabs">
            <button
              onClick={() => setActiveTab("public")}
              className={`py-4 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "public"
                  ? "border-amen-primary dark:border-amen-primary-light text-amen-primary dark:text-amen-primary-light"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <div className="flex items-center gap-2">
                <LinkIcon className="h-4 w-4" />
                Lien public
              </div>
            </button>
            <button
              onClick={() => setActiveTab("user")}
              className={`py-4 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "user"
                  ? "border-amen-primary dark:border-amen-primary-light text-amen-primary dark:text-amen-primary-light"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Avec un utilisateur
              </div>
            </button>
            <button
              onClick={() => setActiveTab("email")}
              className={`py-4 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "email"
                  ? "border-amen-primary dark:border-amen-primary-light text-amen-primary dark:text-amen-primary-light"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Envoyer par email
              </div>
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Messages */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <Check className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" />
              <p className="text-sm text-green-600 dark:text-green-400">{success}</p>
            </div>
          )}

          {/* Tab: Lien public */}
          {activeTab === "public" && (
            <div className="space-y-6">
              {publicUrl ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Lien de partage
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={publicUrl}
                        readOnly
                        className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100"
                      />
                      <button
                        onClick={handleCopyLink}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
                      >
                        {copied ? (
                          <>
                            <Check className="h-4 w-4" />
                            CopiÃ©
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            Copier
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setPublicUrl(null)
                      setIsPublic(false)
                      setPublicPassword("")
                      setPublicExpiresInDays(null)
                      setPublicDownloadLimit(null)
                    }}
                    className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    CrÃ©er un nouveau lien
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    <div>
                      <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                        <input
                          type="checkbox"
                          checked={isPublic}
                          onChange={(e) => setIsPublic(e.target.checked)}
                          className="rounded border-slate-300 dark:border-slate-600"
                        />
                        CrÃ©er un lien public
                      </label>
                    </div>

                    {isPublic && (
                      <>
                        <div>
                          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                            <Lock className="h-4 w-4" />
                            Protection par mot de passe (optionnel)
                          </label>
                          <input
                            type="password"
                            value={publicPassword}
                            onChange={(e) => setPublicPassword(e.target.value)}
                            placeholder="Mot de passe"
                            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                          />
                        </div>

                        <div>
                          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                            <Calendar className="h-4 w-4" />
                            Expiration (optionnel)
                          </label>
                          <input
                            type="number"
                            value={publicExpiresInDays || ""}
                            onChange={(e) => setPublicExpiresInDays(e.target.value ? parseInt(e.target.value) : null)}
                            placeholder="Nombre de jours"
                            min="1"
                            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                          />
                        </div>

                        <div>
                          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                            <Download className="h-4 w-4" />
                            Limite de tÃ©lÃ©chargements (optionnel)
                          </label>
                          <input
                            type="number"
                            value={publicDownloadLimit || ""}
                            onChange={(e) => setPublicDownloadLimit(e.target.value ? parseInt(e.target.value) : null)}
                            placeholder="Nombre maximum de tÃ©lÃ©chargements"
                            min="1"
                            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    onClick={handleCreatePublicShare}
                    disabled={loading || !isPublic}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? "CrÃ©ation..." : "CrÃ©er le lien"}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Tab: Partage avec utilisateur */}
          {activeTab === "user" && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  SÃ©lectionner un utilisateur
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value="">Choisir un utilisateur...</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name || user.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Permission
                </label>
                <select
                  value={userPermission}
                  onChange={(e) => setUserPermission(e.target.value as SharePermission)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value={SharePermission.VIEW}>
                    <Eye className="h-4 w-4 inline mr-2" />
                    Lecture seule
                  </option>
                  <option value={SharePermission.DOWNLOAD}>
                    <Download className="h-4 w-4 inline mr-2" />
                    Lecture + TÃ©lÃ©chargement
                  </option>
                  <option value={SharePermission.EDIT}>
                    <Edit className="h-4 w-4 inline mr-2" />
                    Modification
                  </option>
                </select>
              </div>

              <button
                onClick={handleCreateUserShare}
                disabled={loading || !selectedUserId}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Partage..." : "Partager"}
              </button>
            </div>
          )}

          {/* Tab: Envoyer par email */}
          {activeTab === "email" && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Adresse email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="email@example.com"
                  required
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Nom du destinataire (optionnel)
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Nom du destinataire"
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Message (optionnel)
                </label>
                <textarea
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  placeholder="Message personnalisÃ©..."
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-none"
                />
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={createEmailShareLink}
                    onChange={(e) => setCreateEmailShareLink(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                  CrÃ©er un lien de partage sÃ©curisÃ©
                </label>

                {createEmailShareLink && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Expiration du lien (jours)
                    </label>
                    <input
                      type="number"
                      value={emailShareExpiresInDays}
                      onChange={(e) => setEmailShareExpiresInDays(parseInt(e.target.value) || 7)}
                      min="1"
                      className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                    />
                  </div>
                )}
              </div>

              <button
                onClick={handleSendEmail}
                disabled={loading || !recipientEmail}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Mail className="h-4 w-4" />
                {loading ? "Envoi..." : "Envoyer"}
              </button>
            </div>
          )}

          {/* Liste des partages existants */}
          {existingShares.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Partages actifs ({existingShares.length})
              </h3>
              <div className="space-y-2">
                {existingShares.map((share) => (
                  <div
                    key={share.id}
                    className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
                  >
                    <div className="flex-1">
                      {share.isPublic ? (
                        <div className="flex items-center gap-2">
                          <LinkIcon className="h-4 w-4 text-slate-500" />
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            Lien public
                          </span>
                          {share.password && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              (ProtÃ©gÃ©)
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-slate-500" />
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {share.sharedWith?.name || share.sharedWith?.email || "Utilisateur"}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            ({share.permission})
                          </span>
                        </div>
                      )}
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        CrÃ©Ã© le {new Date(share.createdAt).toLocaleDateString("fr-FR")}
                        {share.expiresAt && (
                          <> â€¢ Expire le {new Date(share.expiresAt).toLocaleDateString("fr-FR")}</>
                        )}
                        {share.downloadLimit && (
                          <> â€¢ {share.downloadCount}/{share.downloadLimit} tÃ©lÃ©chargements</>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteShare(share.id)}
                      className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      title="Supprimer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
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

