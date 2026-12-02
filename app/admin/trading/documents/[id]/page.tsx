import { notFound } from "next/navigation"
import { requirePermission } from "@/lib/rbac"
import { getDocumentById } from "@/app/actions/document"
import { PrintButton } from "@/app/admin/_components/PrintButton"
import Link from "next/link"
import { ArrowLeft, Download, FileText, Calendar, User, Folder } from "lucide-react"
import { DocumentDetailClient } from "./_components/DocumentDetailClient"
import { DocumentShareButton } from "./_components/DocumentShareButton"

export const dynamic = "force-dynamic"

interface DocumentDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function DocumentDetailPage({ params }: DocumentDetailPageProps) {
  await requirePermission("trading:documents:read")

  const { id } = await params
  const result = await getDocumentById(id)

  if (result.error || !result.document) {
    notFound()
  }

  const document = result.document

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-"
    if (bytes < 1024) return bytes + " B"
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
    return (bytes / (1024 * 1024)).toFixed(2) + " MB"
  }

  const DOCUMENT_TYPE_LABELS: Record<string, string> = {
    PASSPORT: "Passeport",
    CIN: "Carte d'identité",
    CG: "Carte grise",
    BL: "Bill of Lading",
    OTHER: "Autre",
    CERTIFICAT_ORIGINE: "Certificat d'origine",
    CERTIFICAT_CONFORMITE: "Certificat de conformité",
    FACTURE_COMMERCIALE: "Facture commerciale",
    LISTE_COLISAGE: "Liste de colisage",
    CERTIFICAT_DOUANE: "Certificat douanier",
    AWB: "AWB",
    CMR: "CMR",
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/trading/documents"
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
              {document.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
              {DOCUMENT_TYPE_LABELS[document.type] || document.type}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PrintButton />
          <DocumentShareButton documentId={document.id} documentName={document.name} />
          <a
            href={document.url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3E4E6F] hover:bg-[#2E3A5F] dark:bg-[#5A6A8F] dark:hover:bg-[#4A5A7F] rounded-lg transition-colors"
          >
            <Download className="h-4 w-4" />
            Télécharger
          </a>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Colonne principale - Prévisualisation */}
        <div className="lg:col-span-2 space-y-6">
          {/* Prévisualisation */}
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Prévisualisation
              </h2>
            </div>
            <div className="p-6">
              <DocumentDetailClient document={document} />
            </div>
          </div>
        </div>

        {/* Colonne latérale - Métadonnées */}
        <div className="space-y-6">
          {/* Informations générales */}
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Informations
              </h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                  <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Type
                  </p>
                  <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                    {DOCUMENT_TYPE_LABELS[document.type] || document.type}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                  <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Taille
                  </p>
                  <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatFileSize(document.size)}
                  </p>
                </div>
              </div>

              {document.mimeType && (
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                    <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Type MIME
                    </p>
                    <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                      {document.mimeType}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                  <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Date de création
                  </p>
                  <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                    {new Date(document.createdAt).toLocaleDateString("fr-FR", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                  <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Dernière modification
                  </p>
                  <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                    {new Date(document.updatedAt).toLocaleDateString("fr-FR", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Relations */}
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Relations
              </h2>
            </div>
            <div className="p-6 space-y-4">
              {document.user && (
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                    <User className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Client
                    </p>
                    <Link
                      href={`/admin/trading/clients/${document.user.id}`}
                      className="text-sm text-[#3E4E6F] dark:text-[#5A6A8F] hover:underline mt-0.5 block"
                    >
                      {document.user.name || document.user.email}
                    </Link>
                  </div>
                </div>
              )}

              {document.dossier ? (
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                    <Folder className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Dossier
                    </p>
                    <Link
                      href={`/admin/trading/dossiers/${document.dossier.id}`}
                      className="text-sm text-[#3E4E6F] dark:text-[#5A6A8F] hover:underline mt-0.5 block"
                    >
                      {document.dossier.id.slice(0, 8)}...
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                    <Folder className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Dossier
                    </p>
                    <p className="text-sm text-slate-400 dark:text-slate-500 italic mt-0.5">
                      Aucun dossier associé
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Actions
              </h2>
            </div>
            <div className="p-6 space-y-3">
              <a
                href={document.url}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3E4E6F] hover:bg-[#2E3A5F] dark:bg-[#5A6A8F] dark:hover:bg-[#4A5A7F] rounded-lg transition-colors"
              >
                <Download className="h-4 w-4" />
                Télécharger
              </a>
              <DocumentDetailClient document={document} showActions={true} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

