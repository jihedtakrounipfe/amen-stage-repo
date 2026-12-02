"use client"

import { useState } from "react"
import { updatePaymentTerms, recordPayment } from "@/app/actions/sale-workflow"
import { PaymentMethod, PaymentStatus, SaleType } from "@prisma/client"
import { DollarSign, Calendar, AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react"

interface PaymentManagerProps {
  workflowId: string
  saleId: string
  workflow: any
  saleType: SaleType
  saleAmount: number
}

const paymentMethodLabels: Record<PaymentMethod, string> = {
  ADVANCE_30_70: "30% avance, 70% à livraison",
  ADVANCE_50_50: "50% avance, 50% à livraison",
  ADVANCE_70_30: "70% avance, 30% à livraison",
  FULL_PAYMENT_TT: "100% paiement TT",
  LETTER_OF_CREDIT: "Lettre de crédit",
  OTHER: "Autre",
}

const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: "En attente",
  PARTIAL: "Partiel",
  COMPLETED: "Complété",
  OVERDUE: "En retard",
}

export function PaymentManager({
  workflowId,
  saleId,
  workflow,
  saleType,
  saleAmount,
}: PaymentManagerProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [showPaymentForm, setShowPaymentForm] = useState(false)

  const paymentMethod = workflow.paymentMethod
  const paymentSchedule = Array.isArray(workflow.paymentSchedule) ? workflow.paymentSchedule : []
  const clientPayments = Array.isArray(workflow.clientPayments) ? workflow.clientPayments : []
  const supplierPayments = Array.isArray(workflow.supplierPayments) ? workflow.supplierPayments : []
  const clientPaymentStatus = workflow.clientPaymentStatus || PaymentStatus.PENDING
  const supplierPaymentStatus = workflow.supplierPaymentStatus || PaymentStatus.PENDING

  const isTriangular = saleType === SaleType.TRIANGULAIRE

  async function handleSetPaymentTerms(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    const method = formData.get("paymentMethod") as PaymentMethod

    try {
      const result = await updatePaymentTerms(workflowId, {
        paymentMethod: method,
        amount: saleAmount,
        paymentTerms: {
          notes: formData.get("notes") as string,
        },
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la définition des conditions de paiement")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleRecordPayment(e: React.FormEvent<HTMLFormElement>, type: "CLIENT" | "SUPPLIER") {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    const amount = parseFloat(formData.get("amount") as string)
    const date = new Date(formData.get("date") as string)
    const method = formData.get("method") as string
    const reference = formData.get("reference") as string
    const notes = formData.get("notes") as string

    try {
      const result = await recordPayment(workflowId, {
        type,
        amount,
        date,
        method,
        reference,
        notes,
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setShowPaymentForm(false)
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'enregistrement du paiement")
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalClientPaid = clientPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0)
  const totalSupplierPaid = supplierPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0)
  const clientRemaining = saleAmount - totalClientPaid
  const supplierRemaining = saleAmount - totalSupplierPaid

  // Vérifier les paiements en retard
  const overduePayments = paymentSchedule.filter((schedule: any) => {
    if (schedule.status === "PAID") return false
    const dueDate = new Date(schedule.dueDate)
    return dueDate < new Date()
  })

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400">
          Opération réussie
        </div>
      )}

      {/* Alertes de paiements en retard */}
      {overduePayments.length > 0 && (
        <div className="p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h3 className="font-semibold text-orange-900 dark:text-orange-100">
              Paiements en retard ({overduePayments.length})
            </h3>
          </div>
          <div className="space-y-1 text-sm text-orange-800 dark:text-orange-200">
            {overduePayments.map((payment: any, index: number) => (
              <div key={index}>
                {payment.amount.toLocaleString("fr-FR", {
                  style: "currency",
                  currency: "USD",
                })}{" "}
                dû le {new Date(payment.dueDate).toLocaleDateString("fr-FR")}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Configuration des conditions de paiement */}
      {!paymentMethod && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Définir les conditions de paiement
          </h3>
          <form onSubmit={handleSetPaymentTerms} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Mode de paiement
              </label>
              <select
                name="paymentMethod"
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              >
                <option value="">Sélectionner</option>
                {Object.entries(paymentMethodLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Notes (optionnel)
              </label>
              <textarea
                name="notes"
                rows={3}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  En cours...
                </>
              ) : (
                <>
                  <DollarSign className="h-4 w-4" />
                  Définir les conditions
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Échéances de paiement */}
      {paymentMethod && paymentSchedule.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Échéances de paiement
          </h3>
          <div className="space-y-3">
            {paymentSchedule.map((schedule: any, index: number) => {
              const isOverdue = new Date(schedule.dueDate) < new Date() && schedule.status !== "PAID"
              return (
                <div
                  key={index}
                  className={`p-3 rounded-lg border ${
                    schedule.status === "PAID"
                      ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800"
                      : isOverdue
                        ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                        : "bg-slate-50 dark:bg-slate-700/50 border-slate-200 dark:border-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {schedule.amount.toLocaleString("fr-FR", {
                          style: "currency",
                          currency: "USD",
                        })}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        Échéance: {new Date(schedule.dueDate).toLocaleDateString("fr-FR")}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {schedule.status === "PAID" ? (
                        <CheckCircle2 className="h-5 w-5 text-green-500" />
                      ) : (
                        <Clock className="h-5 w-5 text-slate-400" />
                      )}
                      <span
                        className={`text-sm font-medium ${
                          schedule.status === "PAID"
                            ? "text-green-700 dark:text-green-400"
                            : isOverdue
                              ? "text-red-700 dark:text-red-400"
                              : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {schedule.status === "PAID" ? "Payé" : isOverdue ? "En retard" : "En attente"}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Paiements client */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Paiements Client
          </h3>
          <button
            onClick={() => setShowPaymentForm(!showPaymentForm)}
            className="px-3 py-1 text-sm font-medium text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F]"
          >
            {showPaymentForm ? "Annuler" : "Enregistrer un paiement"}
          </button>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut:</span>
            <span
              className={`px-2 py-1 rounded text-sm font-semibold ${
                clientPaymentStatus === PaymentStatus.COMPLETED
                  ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                  : clientPaymentStatus === PaymentStatus.PARTIAL
                    ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                    : clientPaymentStatus === PaymentStatus.OVERDUE
                      ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
              }`}
            >
              {paymentStatusLabels[clientPaymentStatus]}
            </span>
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Payé: {totalClientPaid.toLocaleString("fr-FR", { style: "currency", currency: "USD" })} /{" "}
            {saleAmount.toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
          </div>
          {clientRemaining > 0 && (
            <div className="text-sm text-orange-600 dark:text-orange-400 mt-1">
              Restant: {clientRemaining.toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
            </div>
          )}
        </div>

        {showPaymentForm && (
          <form
            onSubmit={(e) => handleRecordPayment(e, "CLIENT")}
            className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg space-y-3 mb-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Montant
              </label>
              <input
                type="number"
                name="amount"
                required
                step="0.01"
                min="0.01"
                max={clientRemaining}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                type="date"
                name="date"
                required
                defaultValue={new Date().toISOString().split("T")[0]}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Méthode
                </label>
                <input
                  type="text"
                  name="method"
                  placeholder="TT, Virement, etc."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Référence
                </label>
                <input
                  type="text"
                  name="reference"
                  placeholder="N° de transaction"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes (optionnel)
              </label>
              <textarea
                name="notes"
                rows={2}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  En cours...
                </>
              ) : (
                <>
                  <DollarSign className="h-4 w-4" />
                  Enregistrer
                </>
              )}
            </button>
          </form>
        )}

        {clientPayments.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Historique</h4>
            {clientPayments.map((payment: any, index: number) => (
              <div
                key={index}
                className="p-2 bg-slate-50 dark:bg-slate-700/50 rounded text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {payment.amount.toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {new Date(payment.date).toLocaleDateString("fr-FR")}
                  </span>
                </div>
                {payment.method && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {payment.method} {payment.reference && `• ${payment.reference}`}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Paiements fournisseur (Triangulaire) */}
      {isTriangular && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Paiements Fournisseur
          </h3>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut:</span>
              <span
                className={`px-2 py-1 rounded text-sm font-semibold ${
                  supplierPaymentStatus === PaymentStatus.COMPLETED
                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    : supplierPaymentStatus === PaymentStatus.PARTIAL
                      ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {paymentStatusLabels[supplierPaymentStatus]}
              </span>
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-400">
              Payé: {totalSupplierPaid.toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
            </div>
          </div>

          {supplierPayments.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Historique</h4>
              {supplierPayments.map((payment: any, index: number) => (
                <div
                  key={index}
                  className="p-2 bg-slate-50 dark:bg-slate-700/50 rounded text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {payment.amount.toLocaleString("fr-FR", { style: "currency", currency: "USD" })}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {new Date(payment.date).toLocaleDateString("fr-FR")}
                    </span>
                  </div>
                  {payment.method && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {payment.method} {payment.reference && `• ${payment.reference}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}



