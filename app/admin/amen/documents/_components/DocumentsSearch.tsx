"use client"

import { useState, useEffect } from "react"
import { Search } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"

export function DocumentsSearch() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "")

  useEffect(() => {
    // Synchroniser avec les paramÃ¨tres d'URL
    const urlSearch = searchParams.get("search") || ""
    if (urlSearch !== searchQuery) {
      setSearchQuery(urlSearch)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const handleSearch = (value: string) => {
    setSearchQuery(value)
    
    // Mettre Ã  jour l'URL avec le paramÃ¨tre de recherche
    const params = new URLSearchParams(searchParams.toString())
    if (value.trim()) {
      params.set("search", value.trim())
    } else {
      params.delete("search")
    }
    params.delete("page") // RÃ©initialiser Ã  la page 1 lors d'une nouvelle recherche
    
    router.push(`/admin/amen/documents?${params.toString()}`)
  }

  return (
    <div className="relative flex-1">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
      <input
        type="text"
        placeholder="Rechercher par nom, client ou dossier..."
        value={searchQuery}
        onChange={(e) => handleSearch(e.target.value)}
        className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
      />
    </div>
  )
}
