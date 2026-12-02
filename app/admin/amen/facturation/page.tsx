import Link from "next/link"
import { FileText, Receipt } from "lucide-react"

export default function FacturationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
          Facturation
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Gestion des factures et devis
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Link href="/admin/amen/facturation/factures" className="group">
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 hover:shadow-lg transition-all duration-200 hover:border-amen-primary/40 dark:hover:border-amen-primary/50">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-amen-primary/10 dark:bg-amen-primary/20 rounded-lg">
                <Receipt className="h-6 w-6 text-amen-primary dark:text-amen-primary-light" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Factures</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">Gérer les factures</p>
              </div>
            </div>
          </div>
        </Link>

        <Link href="/admin/amen/facturation/devis" className="group">
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 hover:shadow-lg transition-all duration-200 hover:border-amen-primary/40 dark:hover:border-amen-primary/50">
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
      </div>
    </div>
  )
}
