"use client"

import { useEffect, useState } from "react"
import { ChevronRight, Home, Folder } from "lucide-react"
import { useRouter } from "next/navigation"
import { getFolderById } from "@/app/actions/folder"

interface FolderBreadcrumbProps {
  currentFolderId?: string | null
}

interface BreadcrumbItem {
  id: string | null
  name: string
}

export function FolderBreadcrumb({ currentFolderId }: FolderBreadcrumbProps) {
  const router = useRouter()
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([{ id: null, name: "Tous les documents" }])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const loadBreadcrumbs = async () => {
      if (!currentFolderId) {
        setBreadcrumbs([{ id: null, name: "Tous les documents" }])
        return
      }

      setLoading(true)
      try {
        const result = await getFolderById(currentFolderId)
        if (result.success && result.folder) {
          const items: BreadcrumbItem[] = [{ id: null, name: "Tous les documents" }]
          let current = result.folder

          // Construire le chemin depuis la racine
          const path: Array<{ id: string; name: string }> = []
          while (current) {
            path.unshift({ id: current.id, name: current.name })
            if (current.parent) {
              current = current.parent
            } else {
              break
            }
          }

          items.push(...path.map((f) => ({ id: f.id, name: f.name })))
          setBreadcrumbs(items)
        }
      } catch (error) {
        console.error("Error loading breadcrumbs:", error)
      } finally {
        setLoading(false)
      }
    }

    loadBreadcrumbs()
  }, [currentFolderId])

  const handleBreadcrumbClick = (folderId: string | null) => {
    const params = new URLSearchParams(window.location.search)
    if (folderId) {
      params.set("folderId", folderId)
    } else {
      params.delete("folderId")
    }
    params.delete("page")
    router.push(`/admin/amen/documents?${params.toString()}`)
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Home className="h-4 w-4" />
        <span>Chargement...</span>
      </div>
    )
  }

  return (
    <nav className="flex items-center gap-2 text-sm">
      {breadcrumbs.map((item, index) => (
        <div key={item.id || "root"} className="flex items-center gap-2">
          {index === 0 ? (
            <button
              onClick={() => handleBreadcrumbClick(item.id)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <Home className="h-4 w-4" />
              <span>{item.name}</span>
            </button>
          ) : (
            <>
              <ChevronRight className="h-4 w-4 text-slate-400" />
              <button
                onClick={() => handleBreadcrumbClick(item.id)}
                className={`px-2 py-1 rounded-lg transition-colors ${
                  index === breadcrumbs.length - 1
                    ? "font-semibold text-amen-primary dark:text-amen-primary-light"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <div className="flex items-center gap-1">
                  <Folder className="h-4 w-4" />
                  <span>{item.name}</span>
                </div>
              </button>
            </>
          )}
        </div>
      ))}
    </nav>
  )
}


