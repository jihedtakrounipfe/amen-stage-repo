import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, DocumentType, DocumentVisibility, FolderVisibility } from "@prisma/client"
import { DocumentsFilters } from "./_components/DocumentsFilters"
import { DocumentsTable } from "./_components/DocumentsTable"
import { DocumentUpload } from "./_components/DocumentUpload"
import { Upload, Download } from "lucide-react"
import { DocumentsPageClient } from "./_components/DocumentsPageClient"
import { getAmenDocuments } from "@/app/actions/amen-document"
import { exportAmenDocuments } from "@/app/actions/amen-document"
import { getFolders } from "@/app/actions/folder"

export const dynamic = "force-dynamic"

interface DocumentsPageProps {
  searchParams: Promise<{
    page?: string
    limit?: string
    type?: string
    search?: string
    dossierId?: string
    folderId?: string
    userId?: string
    dateFrom?: string
    dateTo?: string
    showUpload?: string
    visibility?: string
  }>
}

export default async function AmenDocumentsAdminPage({ searchParams }: DocumentsPageProps) {
  await requirePermission("amen:documents:read")

  const params = await searchParams
  const page = parseInt(params.page || "1")
  const limit = parseInt(params.limit || "20")

  // Construire les filtres pour getAmenDocuments
  const filters: any = {
    page,
    limit,
  }

  if (params.type) {
    filters.type = params.type as DocumentType
  }

  if (params.search) {
    filters.search = params.search
  }

  if (params.dossierId !== undefined) {
    filters.dossierId = params.dossierId === "null" ? null : params.dossierId
  }

  if (params.folderId !== undefined) {
    filters.folderId = params.folderId === "null" ? null : params.folderId
  }

  if (params.userId) {
    filters.userId = params.userId
  }

  if (params.dateFrom) {
    filters.dateFrom = new Date(params.dateFrom)
  }

  if (params.dateTo) {
    filters.dateTo = new Date(params.dateTo)
  }

  // Par défaut, afficher les documents entreprise si aucune visibilité n'est spécifiée
  if (params.visibility && (params.visibility === "PRIVATE" || params.visibility === "COMPANY")) {
    filters.visibility = params.visibility as DocumentVisibility
  } else {
    // Par défaut, afficher les documents entreprise
    filters.visibility = DocumentVisibility.COMPANY
  }

  // Récupérer les documents avec pagination
  const result = await getAmenDocuments(filters)

  if (result.error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Documents
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des documents AMEN
          </p>
        </div>
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>
        </div>
      </div>
    )
  }

  const documents = result.documents || []
  const pagination = result.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 }

  // Récupérer les sous-dossiers du dossier actuel
  const currentFolderId = params.folderId === "null" ? null : params.folderId
  const visibility = params.visibility && (params.visibility === "PRIVATE" || params.visibility === "COMPANY")
    ? (params.visibility === "PRIVATE" ? FolderVisibility.PRIVATE : FolderVisibility.COMPANY)
    : FolderVisibility.COMPANY

  const foldersResult = await getFolders({
    parentId: currentFolderId || undefined,
    visibility: visibility,
    businessUnit: BusinessUnit.AMEN,
  })

  const subfolders = foldersResult.success ? foldersResult.folders || [] : []

  // Convertir les dates en strings pour les composants client
  const documentsWithStringDates = documents.map((doc) => ({
    ...doc,
    createdAt: doc.createdAt.toISOString(),
  }))

  // Pour les filtres, utiliser uniquement les documents paginés
  // Les filtres seront gérés côté serveur via les searchParams
  return (
    <DocumentsPageClient
      documents={documentsWithStringDates}
      allDocuments={documentsWithStringDates} // Utiliser les mêmes documents pour les filtres
      pagination={pagination}
      searchParams={params}
      subfolders={subfolders}
    />
  )
}
