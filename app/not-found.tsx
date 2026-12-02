import { Card, CardContent } from "@/components/ui/card"
import { FileQuestion, Search } from "lucide-react"

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
      <Card className="w-full max-w-lg shadow-2xl border-slate-200 dark:border-slate-700">
        <CardContent className="pt-12 pb-8 px-8 text-center">
          {/* Icon Container with Animation */}
          <div className="inline-flex items-center justify-center w-24 h-24 bg-blue-100 dark:bg-blue-900/30 rounded-full mb-6 relative">
            <div className="absolute inset-0 rounded-full bg-blue-200 dark:bg-blue-800/50 animate-ping opacity-20" />
            <FileQuestion className="h-12 w-12 text-blue-600 dark:text-blue-400 relative z-10" />
          </div>

          {/* Error Code with Gradient */}
          <h1 className="text-7xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent mb-4">
            404
          </h1>

          {/* Title */}
          <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-200 mb-3">
            Page non trouvée
          </h2>

          {/* Description */}
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-8 leading-relaxed max-w-md mx-auto">
            Désolé, la page que vous recherchez n&apos;existe pas ou a été déplacée. 
            Vérifiez l&apos;URL ou retournez à la page d&apos;accueil.
          </p>

          {/* Additional Info */}
          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Search className="h-3 w-3" />
              <span>Essayez de rechercher ce que vous cherchez</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

