import Link from "next/link"
import { FileText, Receipt, FileCheck } from "lucide-react"

export default function FacturationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Facturation
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Gestion des factures, devis et proforma
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Link href="/admin/trading/facturation/factures" className="group">
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 hover:shadow-lg transition-all duration-200 hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)]">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-lg">
                <Receipt className="h-6 w-6 text-[#3E4E6F] dark:text-[#5A6A8F]" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Factures</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">Gérer les factures</p>
              </div>
            </div>
          </div>
        </Link>

        <Link href="/admin/trading/facturation/devis" className="group">
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 hover:shadow-lg transition-all duration-200 hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)]">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-pink-50 dark:bg-pink-900/30 rounded-lg">
                <FileText className="h-6 w-6 text-pink-600 dark:text-pink-400" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Devis</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">Gérer les devis</p>
              </div>
            </div>
          </div>
        </Link>

        <Link href="/admin/trading/facturation/proforma" className="group">
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 hover:shadow-lg transition-all duration-200 hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)]">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-lg">
                <FileCheck className="h-6 w-6 text-[#3E4E6F] dark:text-[#5A6A8F]" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Proforma</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">Gérer les proforma</p>
              </div>
            </div>
          </div>
        </Link>
      </div>
    </div>
  )
}


