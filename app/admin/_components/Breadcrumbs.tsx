"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, Home } from "lucide-react"

const routeLabels: Record<string, string> = {
  "/admin/trading": "Dashboard",
  "/admin/amen": "Dashboard",
  articles: "Articles",
  testimonials: "Témoignages",
  vehicles: "Véhicules",
  neuf: "Neufs",
  occasion: "Occasions",
  brands: "Marques & modèles",
  versions: "Versions",
  facturation: "Facturation",
  factures: "Factures",
  devis: "Devis",
  proforma: "Proforma",
  ventes: "Ventes",
  partenaires: "Partenaires",
  amen: "Amen Global Assistance",
  dossiers: "Dossiers",
  documents: "Drive",
  settings: "Paramètres",
  users: "Utilisateurs",
  roles: "Rôles",
  permissions: "Permissions",
}

export function Breadcrumbs() {
  const pathname = usePathname()
  
  // Ignorer les breadcrumbs sur le dashboard
  if (pathname === "/admin/trading" || pathname === "/admin/amen") {
    return null
  }

  const segments = pathname.split("/").filter(Boolean)
  const breadcrumbs: Array<{ label: string; href: string }> = []

  // Dashboard toujours en premier
  if (segments[0] === "admin") {
    const bu = segments[1] === "trading" ? "trading" : "amen"
    breadcrumbs.push({
      label: "Dashboard",
      href: `/admin/${bu}`,
    })
  }

  // Construire les breadcrumbs à partir des segments
  let currentPath = ""
  for (let i = 2; i < segments.length; i++) {
    const segment = segments[i]
    currentPath += `/${segment}`
    
    // Ignorer les IDs (cuid)
    if (segment.length > 20 && !routeLabels[segment]) {
      continue
    }

    const label = routeLabels[segment] || segment.charAt(0).toUpperCase() + segment.slice(1)
    breadcrumbs.push({
      label,
      href: `/admin/${segments[1]}${currentPath}`,
    })
  }

  if (breadcrumbs.length <= 1) {
    return null
  }

  return (
    <nav className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 mb-4">
      <Link
        href={breadcrumbs[0].href}
        className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
      >
        <Home className="h-4 w-4" />
      </Link>
      {breadcrumbs.slice(1).map((crumb, index) => (
        <div key={crumb.href} className="flex items-center gap-2">
          <ChevronRight className="h-3 w-3" />
          {index === breadcrumbs.length - 2 ? (
            <span className="text-slate-900 dark:text-slate-100 font-medium">
              {crumb.label}
            </span>
          ) : (
            <Link
              href={crumb.href}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              {crumb.label}
            </Link>
          )}
        </div>
      ))}
    </nav>
  )
}

