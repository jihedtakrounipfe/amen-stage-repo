"use client"

import { signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { LogOut } from "lucide-react"

export function LogoutButton() {
  const router = useRouter()

  const handleLogout = async () => {
    await signOut({ 
      redirect: false,
      callbackUrl: "/login" 
    })
    router.push("/login")
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all duration-300 hover:border-red-300 hover:bg-red-50 hover:text-red-600 hover:shadow-md dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-red-700 dark:hover:bg-red-900/20 dark:hover:text-red-400"
    >
      <LogOut className="h-4 w-4 shrink-0" />
      <span className="hidden sm:inline">Déconnexion</span>
    </button>
  )
}

