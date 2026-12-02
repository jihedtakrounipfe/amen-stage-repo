import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ShieldX, Lock, Home, ArrowLeft } from "lucide-react"

export default function Unauthorized() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
      <Card className="w-full max-w-md shadow-2xl border-slate-200 dark:border-slate-700">
        <CardContent className="pt-12 pb-8 px-8 text-center">
          {/* Icon Container */}
          <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full mb-6 animate-pulse">
            <ShieldX className="h-10 w-10 text-red-600 dark:text-red-400" />
          </div>

          {/* Error Code */}
          <h1 className="text-6xl font-bold text-slate-900 dark:text-slate-100 mb-3">
            403
          </h1>

          {/* Title */}
          <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-200 mb-3">
            Accès non autorisé
          </h2>

          {/* Description */}
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
            Vous n&apos;avez pas les permissions nécessaires pour accéder à cette ressource.
            Veuillez contacter un administrateur si vous pensez qu&apos;il s&apos;agit d&apos;une erreur.
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              asChild
              variant="outline"
              className="w-full sm:w-auto"
            >
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Accueil
              </Link>
            </Button>
            <Button
              asChild
              className="w-full sm:w-auto"
            >
              <Link href="/dashboard">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Retour au dashboard
              </Link>
            </Button>
          </div>

          {/* Additional Info */}
          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Lock className="h-3 w-3" />
              <span>Accès restreint</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

