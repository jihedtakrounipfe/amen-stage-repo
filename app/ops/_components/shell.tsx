import { headers } from "next/headers"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import type { OpsContext } from "@/lib/ops/context"
import { canOpenPage, homeFor } from "@/lib/ops/pages"
import { OpsMobileBar, OpsTopNav, type NavGroup, type NavIcon, type NavLink } from "./nav"

type Item = {
  href: string
  label: string
  short?: string
  hint?: string
  icon: NavIcon
  show: (ctx: OpsContext) => boolean
}

type Group = { title: string; icon: NavIcon; items: Item[] }

const always = () => true

/** Six menus déroulants, rangés par métier. */
const GROUPS: Group[] = [
  {
    title: "Pilotage",
    icon: "dashboard",
    items: [
      { href: "/", label: "Tableau de bord", short: "Accueil", hint: "Chiffres du jour, marges, stock, vendeurs", icon: "dashboard", show: always },
      { href: "/carte", label: "Carte terrain", short: "Carte", hint: "Clients, voitures et dépôts sur la carte", icon: "map", show: always },
      { href: "/objectifs", label: "Objectifs", hint: "Par vendeur, article, mois ou année", icon: "target", show: always },
      {
        href: "/performance",
        label: "Performance vendeurs",
        hint: "Marges, clients actifs, couverture, visites",
        icon: "chart",
        show: (ctx) => ctx.canObjectives || ctx.canInsights || ctx.role === "ADMIN",
      },
      { href: "/planning", label: "Planning des visites", hint: "Proposer aux vendeurs les clients à voir", icon: "route", show: (ctx) => ctx.canPlanning },
      {
        href: "/conseiller",
        label: "Conseiller IA",
        hint: "Calendrier de visites, achats, conseils, questions",
        icon: "brain",
        show: (ctx) => ctx.role === "ADMIN" || ctx.canInsights || ctx.canFinance,
      },
      {
        href: "/indicateurs",
        label: "Analyses",
        hint: "Couverture, top clients, produits, retards",
        icon: "chart",
        show: (ctx) => ctx.canObjectives || ctx.canInsights || ctx.canFinance,
      },
    ],
  },
  {
    title: "Vente",
    icon: "sell",
    items: [
      { href: "/jour", label: "Ma journée", short: "Journée", hint: "Le programme du vendeur aujourd’hui", icon: "day", show: (ctx) => ctx.canSell },
      { href: "/terrain", label: "Vendre", short: "Vendre", hint: "BL ou facture depuis la voiture", icon: "sell", show: (ctx) => ctx.canSell },
      {
        href: "/ventes/nouvelle",
        label: "Nouvelle pièce (bureau)",
        short: "Pièce",
        hint: "BL ou facture saisis au bureau, en tableau",
        icon: "receipt",
        show: (ctx) => ctx.canSell && (ctx.canDelivery || ctx.canInvoice),
      },
      { href: "/sortie", label: "Chargement voiture", short: "Chargement", hint: "Bon de sortie du dépôt et arrêté du soir", icon: "truck", show: (ctx) => ctx.canSell || ctx.canStock },
      { href: "/tournees", label: "Tournées", short: "Tournées", hint: "Planifier et suivre les passages", icon: "route", show: (ctx) => ctx.canSell || ctx.canObjectives },
      { href: "/ventes/avoir", label: "Retour / avoir", short: "Retour", hint: "Le client rend de la marchandise", icon: "receipt", show: (ctx) => ctx.canSell || ctx.canStock },
      { href: "/caisse", label: "Caisse magasin", short: "Magasin", hint: "Vente au comptoir", icon: "store", show: (ctx) => ctx.canSell && ctx.canShop },
    ],
  },
  {
    title: "Clients",
    icon: "users",
    items: [
      { href: "/clients", label: "Clients", short: "Clients", hint: "Fiches, plafonds de crédit, rythme de passage", icon: "users", show: always },
      {
        href: "/echeances",
        label: "Crédits & échéances",
        short: "Crédits",
        hint: "Ce que les clients doivent, retards, chèques",
        icon: "wallet",
        show: (ctx) => ctx.canSell || ctx.canFinance || ctx.canPurchases,
      },
      { href: "/ventes", label: "Ventes & factures", short: "Ventes", hint: "Tickets, BL, factures, avoirs", icon: "receipt", show: always },
    ],
  },
  {
    title: "Stock",
    icon: "package",
    items: [
      { href: "/stock", label: "Stock & articles", short: "Stock", hint: "Quantités par dépôt et voiture, prix", icon: "package", show: (ctx) => ctx.canStock || ctx.canSell },
      { href: "/achats", label: "Achats fournisseurs", short: "Achats", hint: "Réceptions, factures, fournisseurs, gratuités", icon: "bag", show: (ctx) => ctx.canPurchases || ctx.canStock || ctx.canSell },
      { href: "/inventaires", label: "Inventaires", short: "Inventaires", hint: "Contrôle surprise d’un dépôt ou d’une voiture", icon: "clipboard", show: (ctx) => ctx.canInventory || ctx.canInventoryAdjust },
      { href: "/detail", label: "Dépôt web", hint: "Stock réservé à la boutique en ligne", icon: "globe", show: (ctx) => ctx.canStock },
    ],
  },
  {
    title: "Finance",
    icon: "cash",
    items: [
      { href: "/tresorerie", label: "Caisse & banque", short: "Caisse", hint: "Versements des vendeurs, banque, fournisseurs", icon: "cash", show: (ctx) => ctx.canCash || ctx.canSell },
      { href: "/compta", label: "Comptabilité", hint: "Journal, charges, résultat", icon: "book", show: (ctx) => ctx.canFinance },
      { href: "/fiscal", label: "TVA & fiscalité", hint: "Solde TVA, retenues, El Fatoora", icon: "scale", show: (ctx) => ctx.canFinance || ctx.canSettings },
    ],
  },
  {
    title: "Administration",
    icon: "settings",
    items: [
      { href: "/rh", label: "Équipe & paie", hint: "Employés, congés, primes, bulletins", icon: "hr", show: (ctx) => ctx.canHr || ctx.canValidateBonus },
      { href: "/utilisateurs", label: "Utilisateurs", hint: "Comptes, voitures et zones des vendeurs", icon: "user-cog", show: (ctx) => ctx.canUsers },
      { href: "/import", label: "Import Excel", hint: "Articles, clients, fournisseurs, stock, soldes", icon: "import", show: (ctx) => ctx.role === "ADMIN" || ctx.canStock || ctx.canSettings || ctx.canPurchases || ctx.canFinance },
      { href: "/reglages", label: "Rôles & droits", hint: "Qui peut voir et faire quoi", icon: "shield", show: (ctx) => ctx.canSettings },
      { href: "/journal", label: "Journal sensible", hint: "Droits, annulations, crédits, exports : qui a fait quoi", icon: "book", show: (ctx) => ctx.canAudit },
      { href: "/voitures", label: "Parc véhicules", hint: "Activité voitures (achat-revente)", icon: "car", show: (ctx) => ctx.role === "ADMIN" || ctx.canStock },
      { href: "/sourcing", label: "Sourcing", hint: "Dossiers d’import", icon: "globe", show: (ctx) => ctx.role === "ADMIN" || ctx.canPurchases },
    ],
  },
]

/** Barre du bas sur mobile : 4 raccourcis selon le rôle, le reste dans « Menu ». */
const SELLER_TABS = ["/jour", "/terrain", "/clients", "/tresorerie"]
const MANAGER_TABS = ["/", "/carte", "/clients", "/echeances"]

export async function OpsShell({
  ctx,
  children,
}: {
  ctx: OpsContext
  children: React.ReactNode
}) {
  const host = (await headers()).get("host")
  const onOpsHost = isOpsPublicHost(host)

  const toLink = (item: Item): NavLink => ({
    href: opsHref(item.href, onOpsHost),
    label: item.label,
    short: item.short || item.label,
    icon: item.icon,
    hint: item.hint,
  })

  // Menu : le droit « Page : … » du rôle (et le minimum métier), même règle que l'accès à l'adresse.
  const allowed = (item: Item) => item.show(ctx) && canOpenPage(ctx, item.href)
  const groups: NavGroup[] = GROUPS.map((group) => ({
    title: group.title,
    icon: group.icon,
    items: group.items.filter(allowed).map(toLink),
  })).filter((group) => group.items.length > 0)

  const visible = GROUPS.flatMap((group) => group.items).filter(allowed)
  const isFieldSeller = ctx.canSell && !ctx.canFinance && ctx.role !== "ADMIN"
  const primary = (isFieldSeller ? SELLER_TABS : MANAGER_TABS)
    .map((href) => visible.find((item) => item.href === href))
    .filter((item): item is Item => Boolean(item))
    .map(toLink)

  const userName = ctx.name || "Utilisateur"
  const userRole = ctx.role === "ADMIN" ? "Direction" : isFieldSeller ? "Vendeur" : "Collaborateur"
  const homeHref = opsHref(canOpenPage(ctx, "/") ? "/" : homeFor(ctx), onOpsHost)

  return (
    <div className="min-h-screen bg-[#f6f6fb] text-slate-900 antialiased">
      <style>{`
        @media print { .ops-chrome { display: none !important; } .ops-main { padding: 0 !important; max-width: none !important; margin: 0 !important; } }
      `}</style>
      <div
        aria-hidden
        className="ops-chrome pointer-events-none fixed inset-x-0 top-0 -z-0 h-72 bg-[radial-gradient(60%_100%_at_20%_0%,rgba(139,92,246,0.10),transparent),radial-gradient(40%_80%_at_90%_0%,rgba(217,70,239,0.08),transparent)]"
      />
      <OpsTopNav groups={groups} homeHref={homeHref} userName={userName} userRole={userRole} accountHref={opsHref("/compte", onOpsHost)} />
      <OpsMobileBar primary={primary} groups={groups} homeHref={homeHref} userName={userName} userRole={userRole} accountHref={opsHref("/compte", onOpsHost)} />
      <main className="ops-main relative mx-auto w-full min-w-0 max-w-[1400px] overflow-x-clip px-4 py-6 pb-32 sm:px-6 sm:py-8 lg:pb-12 xl:px-8">{children}</main>
    </div>
  )
}

export function OpsMissing() {
  return (
    <div className="rounded-2xl bg-amber-50 p-5 text-sm leading-6 text-amber-950 ring-1 ring-amber-200">
      <p className="font-semibold">Schéma Ops manquant ou obsolète.</p>
      <p className="mt-2">
        Lancez <code className="rounded bg-white px-1">npx prisma db push</code> puis{" "}
        <code className="rounded bg-white px-1">npm run db:seed:ops</code>.
      </p>
    </div>
  )
}
