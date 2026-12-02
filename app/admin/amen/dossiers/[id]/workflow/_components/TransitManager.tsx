"use client"

import { useState } from "react"
import { addIntermediateTransit } from "@/app/actions/sale-workflow"
// TransitType peut ne pas être exporté par Prisma Client
type TransitType = "INSPECTION" | "COMPLIANCE" | "STORAGE" | "OTHER"
import { MapPin, Calendar, FileText, Plus, Loader2, ExternalLink } from "lucide-react"
import Link from "next/link"

interface TransitManagerProps {
  workflowId: string
  saleId: string
  workflow: any
}

const transitTypeLabels: Record<TransitType, string> = {
  INSPECTION: "Inspection",
  COMPLIANCE: "Conformité",
  STORAGE: "Stockage",
  OTHER: "Autre",
}

export function TransitManager({ workflowId, saleId, workflow }: TransitManagerProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const intermediateTransit = Array.isArray(workflow.intermediateTransit)
    ? (workflow.intermediateTransit as any[])
    : []

  async function handleAddTransit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    const type = formData.get("type") as TransitType
    const location = formData.get("location") as string
    const startDate = new Date(formData.get("startDate") as string)
    const endDate = formData.get("endDate") ? new Date(formData.get("endDate") as string) : undefined
    const reason = formData.get("reason") as string

    try {
      const result = await addIntermediateTransit(workflowId, {
        type,
        location,
        startDate,
        endDate,
        reason,
      })

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setShowForm(false)
        setTimeout(() => window.location.reload(), 1000)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'ajout du transit")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400">
          Transit ajouté avec succès
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Transits Intermédiaires
        </h3>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-3 py-1 text-sm font-medium text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Annuler" : "Ajouter un transit"}
        </button>
      </div>

      {showForm && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <form onSubmit={handleAddTransit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Type de transit
              </label>
              <select
                name="type"
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              >
                <option value="">Sélectionner</option>
                {Object.entries(transitTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Localisation
              </label>
              <input
                type="text"
                name="location"
                required
                placeholder="Dubai, UAE"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Date de début
                </label>
                <input
                  type="date"
                  name="startDate"
                  required
                  defaultValue={new Date().toISOString().split("T")[0]}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Date de fin (optionnel)
                </label>
                <input
                  type="date"
                  name="endDate"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Raison / Description
              </label>
              <textarea
                name="reason"
                rows={3}
                placeholder="Inspection de conformité, stockage temporaire..."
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
                  <Plus className="h-4 w-4" />
                  Ajouter le transit
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {intermediateTransit.length === 0 && !showForm && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 text-center">
          <MapPin className="h-12 w-12 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Aucun transit intermédiaire enregistré
          </p>
        </div>
      )}

      {intermediateTransit.length > 0 && (
        <div className="space-y-4">
          {intermediateTransit.map((transit: any) => {
            const isActive = !transit.endDate || new Date(transit.endDate) > new Date()
            return (
              <div
                key={transit.id}
                className={`border rounded-xl p-6 ${
                  isActive
                    ? "border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.1)]"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <MapPin className="h-5 w-5 text-[#3E4E6F] dark:text-[#5A6A8F]" />
                      <h4 className="font-semibold text-slate-900 dark:text-slate-100">{transit.location}</h4>
                      {isActive && (
                        <span className="px-2 py-0.5 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-xs font-medium rounded">
                          Actif
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                      {transitTypeLabels[transit.type as TransitType]}
                    </div>
                  </div>
                  <Link
                    href={`/admin/trading/ventes/${saleId}/workflow/transit/${transit.id}`}
                    className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] flex items-center gap-1 text-sm"
                  >
                    Détails
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Calendar className="h-4 w-4" />
                    <span>
                      Du {new Date(transit.startDate).toLocaleDateString("fr-FR")}
                      {transit.endDate && ` au ${new Date(transit.endDate).toLocaleDateString("fr-FR")}`}
                    </span>
                  </div>
                  {transit.reason && (
                    <div className="text-slate-700 dark:text-slate-300">{transit.reason}</div>
                  )}
                  {transit.documents && Array.isArray(transit.documents) && transit.documents.length > 0 && (
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                      <FileText className="h-4 w-4" />
                      <span>{transit.documents.length} document(s)</span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

