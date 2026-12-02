import { getSessionUser } from "@/lib/rbac"
import { redirect } from "next/navigation"
import { SyncPanel } from "./_components/SyncPanel"

export default async function SyncPage() {
  const user = await getSessionUser()

  // VÃ©rifier les permissions (admin uniquement pour la synchronisation)
  if (!user || user.role !== "ADMIN") {
    redirect("/admin/amen/documents")
  }

  return (
    <div className="h-full w-full space-y-6 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
          Synchronisation Blob Storage
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Synchronisez les dossiers et fichiers entre Blob Storage et la base de donnÃ©es
        </p>
      </div>

      <SyncPanel />
    </div>
  )
}


