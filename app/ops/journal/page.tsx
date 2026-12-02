import { guardPage } from "@/lib/ops/guard"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { OPS_PERMISSIONS } from "@/lib/ops/permission-catalog"
import { OpsPageHeader, OpsPanel } from "../_components/ui"

const ACTIONS: Record<string, string> = {
  DROIT_ACCORDE: "Droit accordé",
  DROIT_RETIRE: "Droit retiré",
  DROIT_PARTICULIER_FIN: "Droit particulier terminé",
  PROFIL_DONNE: "Profil donné",
  PROFIL_RETIRE: "Profil retiré",
  PROFILS_COMPTE: "Profils d’un compte modifiés",
  PROFIL_DROITS: "Droits d’un profil modifiés",
  PROFIL_MODELE: "Profil créé depuis un modèle",
  COMPTE_MODIFIE: "Compte modifié",
  COMPTE_SUPPRIME: "Compte supprimé",
  MOT_DE_PASSE_CHANGE: "Mot de passe changé",
  VENTE_ANNULEE: "Vente annulée",
  FACTURE_AVOIR: "Facture soldée par un avoir",
  CLIENT_MODIFIE: "Fiche client modifiée",
  CLIENT_CREDIT: "Crédit client modifié",
  CLIENT_DESACTIVE: "Client désactivé",
  CLIENT_STATUT: "Statut commercial ou consigne client",
  TOURNEE_KM_CORRIGE: "Kilométrage de tournée corrigé",
  CAISSE_ECART_DECIDE: "Écart de caisse décidé",
  CAISSE_ANNULATION: "Mouvement de caisse annulé",
  INVENTAIRE_LANCE: "Inventaire lancé",
  INVENTAIRE_COMPTE: "Inventaire compté",
  INVENTAIRE_AJUSTEMENT: "Ajustement de stock après inventaire",
  INVENTAIRE_ANNULE: "Inventaire annulé",
  VENDEUR_CATEGORIES: "Catégories de clients d’un vendeur",
  CLIENT_TERRAIN: "Fiche client modifiée sur le terrain",
  EXPORT: "Export de données",
  PLANNING: "Visites planifiées",
}

const label = (key: unknown) => OPS_PERMISSIONS.find((item) => item.key === key)?.label ?? String(key)

/** Journal des actions sensibles : qui a fait quoi, quand. Lecture seule. */
export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guardPage("/journal")
  const ctx = await getOpsContext()
  if (!ctx.canAudit) return <p className="text-sm text-slate-600">Réservé à la direction (droit « Journal des actions sensibles »).</p>
  const sp = await searchParams
  const rows = await prisma.opsAudit
    .findMany({ where: sp.action ? { action: sp.action } : {}, orderBy: { createdAt: "desc" }, take: 300 })
    .catch(() => [] as Array<{ id: string; userId: string; action: string; target: string | null; detail: unknown; createdAt: Date }>)
  const ids = [...new Set(rows.flatMap((row) => [row.userId, row.target ?? ""]).filter(Boolean))]
  const [users, customers] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } }),
    prisma.opsCustomer.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
  ])
  const nameOf = (id: string | null) => {
    if (!id) return ""
    const user = users.find((row) => row.id === id)
    if (user) return user.name || user.email
    return customers.find((row) => row.id === id)?.name ?? id
  }
  const describe = (detail: unknown) => {
    if (!detail || typeof detail !== "object") return ""
    const data = detail as Record<string, unknown>
    const parts: string[] = []
    if (data.droit) parts.push(label(data.droit))
    if (data.jusquau) parts.push(`jusqu’au ${data.jusquau}`)
    if (data.motif) parts.push(`motif : ${data.motif}`)
    if (data.numero) parts.push(String(data.numero))
    if (Array.isArray(data.ajoutes) && data.ajoutes.length) parts.push(`+ ${data.ajoutes.map(label).join(", ")}`)
    if (Array.isArray(data.retires) && data.retires.length) parts.push(`− ${data.retires.map(label).join(", ")}`)
    if (data.avant && data.apres) parts.push(`plafond ${JSON.stringify(data.avant)} → ${JSON.stringify(data.apres)}`)
    if (data.champs && Array.isArray(data.champs)) parts.push(`champs : ${data.champs.join(", ")}`)
    if (data.mois) parts.push(String(data.mois))
    return parts.join(" · ")
  }

  return (
    <div className="space-y-6">
      <OpsPageHeader icon="file" eyebrow="Contrôle" title="Journal des actions sensibles" description="Droits, comptes, mots de passe, annulations, crédits clients, fiches modifiées sur le terrain, exports. Rien ne s’efface." />
      <div className="flex flex-wrap gap-1.5 text-xs">
        <a href="?" className={`rounded-full px-3 py-1 ${!sp.action ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600"}`}>
          Tout
        </a>
        {Object.entries(ACTIONS).map(([key, text]) => (
          <a key={key} href={`?action=${key}`} className={`rounded-full px-3 py-1 ${sp.action === key ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-violet-50"}`}>
            {text}
          </a>
        ))}
      </div>
      <OpsPanel title={`${rows.length} action(s)`} flush>
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="font-semibold text-slate-900">{ACTIONS[row.action] ?? row.action}</span>
                {row.target ? <span className="text-slate-600"> · {nameOf(row.target)}</span> : null}
                <span className="block text-xs text-slate-500">{describe(row.detail)}</span>
              </span>
              <span className="shrink-0 text-right text-xs text-slate-400">
                {nameOf(row.userId)}
                <br />
                {row.createdAt.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", dateStyle: "short", timeStyle: "short" })}
              </span>
            </li>
          ))}
          {!rows.length ? <li className="px-5 py-4 text-sm text-slate-500">Aucune action enregistrée pour l’instant.</li> : null}
        </ul>
      </OpsPanel>
    </div>
  )
}
