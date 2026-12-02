import { getExpenseById, updateExpense, updateExpenseStatus, deleteExpense, deleteExpenseReceipt } from "@/app/actions/expense"
import { requirePermission } from "@/lib/rbac"
import { ExpenseStatus } from "@prisma/client"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CheckCircle2, XCircle, Trash2, FileText, Upload } from "lucide-react"
import { ReceiptUploadForm } from "./ReceiptUploadForm"

export default async function ExpenseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("amen:expenses:read")
  const { id } = await params

  const result = await getExpenseById(id)
  
  if (!result.success || !result.expense) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Dépense introuvable</p>
          <Link href="/admin/amen/depenses" className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary mt-4 inline-block">
            Retour à la liste
          </Link>
        </div>
      </div>
    )
  }

  const expense = result.expense

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      TRANSPORT: "Transport",
      SUPPLIER: "Fournisseur",
      ADMINISTRATIVE: "Administratif",
      TAXES: "Taxes",
      RENT: "Loyer",
      UTILITIES: "Services",
      MARKETING: "Marketing",
      MAINTENANCE: "Maintenance",
      OTHER: "Autre",
    }
    return labels[category] || category
  }

  const getStatusBadge = (status: ExpenseStatus) => {
    const styles = {
      [ExpenseStatus.PENDING]: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
      [ExpenseStatus.PAID]: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
      [ExpenseStatus.CANCELLED]: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    }
    const labels = {
      [ExpenseStatus.PENDING]: "En attente",
      [ExpenseStatus.PAID]: "Payé",
      [ExpenseStatus.CANCELLED]: "Annulé",
    }
    return { style: styles[status] || "", label: labels[status] || status }
  }

  const statusBadge = getStatusBadge(expense.status)

  async function markAsPaid() {
    "use server"
    const res = await updateExpenseStatus(id, ExpenseStatus.PAID)
    if (res.success) {
      redirect(`/admin/amen/depenses/${id}`)
    }
  }

  async function cancelExpense() {
    "use server"
    const res = await updateExpenseStatus(id, ExpenseStatus.CANCELLED)
    if (res.success) {
      redirect(`/admin/amen/depenses/${id}`)
    }
  }

  async function deleteAction() {
    "use server"
    const res = await deleteExpense(id)
    if (res.success) {
      redirect("/admin/amen/depenses")
    }
  }

  async function deleteReceiptAction() {
    "use server"
    const res = await deleteExpenseReceipt(id)
    if (res.success) {
      redirect(`/admin/amen/depenses/${id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/admin/amen/depenses"
              className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Dépenses
            </Link>
            <span className="text-slate-400">/</span>
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{expense.number}</span>
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Dépense {expense.number}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails de la dépense
          </p>
        </div>
        <div className="flex gap-2">
          {expense.status === ExpenseStatus.PENDING && (
            <>
              <form action={markAsPaid}>
                <Button type="submit" size="sm" className="bg-green-600 hover:bg-green-700">
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Marquer comme payé
                </Button>
              </form>
              <form action={cancelExpense}>
                <Button type="submit" size="sm" variant="outline">
                  <XCircle className="h-4 w-4 mr-2" />
                  Annuler
                </Button>
              </form>
            </>
          )}
          <form action={deleteAction}>
            <Button type="submit" size="sm" variant="outline" className="text-red-600 hover:text-red-700">
              <Trash2 className="h-4 w-4 mr-2" />
              Supprimer
            </Button>
          </form>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations générales
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{expense.number}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut</dt>
              <dd>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusBadge.style}`}>
                  {statusBadge.label}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Catégorie</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {getCategoryLabel(expense.category)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date de dépense</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {new Date(expense.expenseDate).toLocaleDateString("fr-FR")}
              </dd>
            </div>
            {expense.paidDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date de paiement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(expense.paidDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Montant</dt>
              <dd className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {expense.amount.toFixed(2)} {expense.currency}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Description</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{expense.description}</dd>
            </div>
            {expense.notes && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Notes</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                  {expense.notes}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Relations
          </h2>
          <dl className="space-y-3">
            {expense.supplier && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Fournisseur</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {expense.supplier.name}
                </dd>
              </div>
            )}
            {expense.sale && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Vente liée</dt>
                <dd className="text-sm">
                  <Link
                    href={`/admin/trading/ventes/${expense.sale.id}`}
                    className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary"
                  >
                    {expense.sale.saleNumber}
                  </Link>
                </dd>
              </div>
            )}
            {expense.dossier && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Dossier lié</dt>
                <dd className="text-sm">
                  <Link
                    href={`/admin/amen/dossiers/${expense.dossier.id}`}
                    className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary"
                  >
                    Dossier {expense.dossier.id.slice(-8)}
                  </Link>
                </dd>
              </div>
            )}
            {(expense.receiptDocument || expense.receiptUrl) && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">Justificatif</dt>
                <dd className="text-sm space-y-2">
                  {expense.receiptDocument ? (
                    <div className="flex items-center gap-2 p-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <FileText className="h-4 w-4 text-slate-600 dark:text-slate-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <a
                          href={expense.receiptDocument.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary underline block truncate"
                        >
                          {expense.receiptDocument.name}
                        </a>
                        {expense.receiptDocument.size && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {(expense.receiptDocument.size / 1024).toFixed(2)} KB
                          </p>
                        )}
                      </div>
                      <form action={deleteReceiptAction} className="flex-shrink-0">
                        <Button
                          type="submit"
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                          title="Supprimer le justificatif"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </form>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <a
                        href={expense.receiptUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary underline"
                      >
                        Voir le justificatif
                      </a>
                      <form action={deleteReceiptAction} className="flex-shrink-0">
                        <Button
                          type="submit"
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                          title="Supprimer le justificatif"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </form>
                    </div>
                  )}
                </dd>
              </div>
            )}
            {!expense.supplier && !expense.sale && !expense.dossier && !expense.receiptUrl && !expense.receiptDocument && (
              <p className="text-sm text-slate-500 dark:text-slate-400">Aucune relation</p>
            )}
          </dl>
        </Card>
      </div>

      {/* Section pour remplacer le justificatif */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Justificatif
        </h2>
        <ReceiptUploadForm expenseId={id} currentDocument={expense.receiptDocument} />
      </Card>
    </div>
  )
}
