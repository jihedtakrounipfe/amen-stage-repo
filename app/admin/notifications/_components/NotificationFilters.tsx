"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Filter, X, CheckCircle2, XCircle, Clock, Bell, Calendar } from "lucide-react"
import { cn } from "@/lib/utils"
import { NotificationStatus, NotificationTrigger } from "@prisma/client"

export function NotificationFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const status = searchParams.get("status") || "all"
  const readStatus = searchParams.get("read") || "all"
  const trigger = searchParams.get("trigger") || "all"
  const period = searchParams.get("period") || "30"

  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "all" || value === "") {
      params.delete(key)
    } else {
      params.set(key, value)
    }
    params.delete("page") // Reset pagination when filtering
    startTransition(() => {
      router.push(`/admin/notifications?${params.toString()}`)
    })
  }

  const clearAllFilters = () => {
    startTransition(() => {
      router.push("/admin/notifications")
    })
  }

  const hasActiveFilters = status !== "all" || readStatus !== "all" || trigger !== "all" || period !== "30"

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Filter className="h-5 w-5 text-slate-600 dark:text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Filtres</h3>
        </div>
        {hasActiveFilters && (
          <button
            onClick={clearAllFilters}
            disabled={isPending}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors flex items-center gap-1"
          >
            <X className="h-3.5 w-3.5" />
            Réinitialiser
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Statut */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Statut
          </label>
          <select
            value={status}
            onChange={(e) => updateFilters("status", e.target.value)}
            disabled={isPending}
            className={cn(
              "w-full px-3 py-2 text-sm rounded-lg border transition-colors",
              "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600",
              "text-slate-900 dark:text-slate-100",
              "focus:outline-none focus:ring-2 focus:ring-trading-primary focus:border-transparent",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            <option value="all">Tous les statuts</option>
            <option value="SENT">Envoyées</option>
            <option value="PENDING">En attente</option>
            <option value="FAILED">Échouées</option>
          </select>
        </div>

        {/* Lu/Non lu */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            État de lecture
          </label>
          <select
            value={readStatus}
            onChange={(e) => updateFilters("read", e.target.value)}
            disabled={isPending}
            className={cn(
              "w-full px-3 py-2 text-sm rounded-lg border transition-colors",
              "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600",
              "text-slate-900 dark:text-slate-100",
              "focus:outline-none focus:ring-2 focus:ring-trading-primary focus:border-transparent",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            <option value="all">Toutes</option>
            <option value="unread">Non lues</option>
            <option value="read">Lues</option>
          </select>
        </div>

        {/* Type de trigger */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Type
          </label>
          <select
            value={trigger}
            onChange={(e) => updateFilters("trigger", e.target.value)}
            disabled={isPending}
            className={cn(
              "w-full px-3 py-2 text-sm rounded-lg border transition-colors",
              "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600",
              "text-slate-900 dark:text-slate-100",
              "focus:outline-none focus:ring-2 focus:ring-trading-primary focus:border-transparent",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            <option value="all">Tous les types</option>
            <option value="STEP_STARTED">Étape démarrée</option>
            <option value="STEP_COMPLETED">Étape complétée</option>
            <option value="STEP_OVERDUE">Étape en retard</option>
            <option value="STEP_BLOCKED">Étape bloquée</option>
          </select>
        </div>

        {/* Période */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Période
          </label>
          <select
            value={period}
            onChange={(e) => updateFilters("period", e.target.value)}
            disabled={isPending}
            className={cn(
              "w-full px-3 py-2 text-sm rounded-lg border transition-colors",
              "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600",
              "text-slate-900 dark:text-slate-100",
              "focus:outline-none focus:ring-2 focus:ring-trading-primary focus:border-transparent",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            <option value="7">7 derniers jours</option>
            <option value="30">30 derniers jours</option>
            <option value="90">3 derniers mois</option>
            <option value="365">1 an</option>
            <option value="all">Tout</option>
          </select>
        </div>
      </div>
    </div>
  )
}



