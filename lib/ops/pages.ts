import type { OpsContext } from "@/lib/ops/context"

/**
 * Pages de l'application et droit qui les ouvre. Chaque page a son droit « Voir la page … » (rôles & droits) :
 * il commande à la fois le menu et l'accès à l'adresse. S'y ajoute le minimum métier (`need`) sans lequel
 * la page serait vide ou inutile (ex. la caisse magasin demande aussi « Caisse magasin »).
 * Les boutons et les chiffres à l'intérieur restent commandés par les droits métier (vendre, stock, prix d'achat…).
 */
export type OpsPage = {
  /** Chemin visible (sans /ops). */
  path: string
  key: string
  label: string
  description: string
  /** Droits métier anciens qui donnaient déjà cette page (reprise automatique pour les rôles existants). */
  legacy: string[]
  need: (ctx: OpsContext) => boolean
}

const any = () => true

export const OPS_PAGES: OpsPage[] = [
  { path: "/", key: "amen:ops:page-dashboard", label: "Tableau de bord", description: "Chiffres de la société : ventes du jour et du mois, encaissements, stock, vendeurs.", legacy: ["amen:ops:finance", "amen:ops:objectives", "amen:ops:insights", "amen:ops:settings"], need: any },
  { path: "/carte", key: "amen:ops:page-map", label: "Carte terrain", description: "Clients, voitures et dépôts sur la carte.", legacy: ["amen:ops:sell", "amen:ops:clients", "amen:ops:objectives"], need: any },
  { path: "/objectifs", key: "amen:ops:page-objectives", label: "Objectifs", description: "Objectifs par vendeur, article, mois ou année.", legacy: ["amen:ops:objectives", "amen:ops:sell", "amen:ops:insights"], need: any },
  { path: "/performance", key: "amen:ops:page-performance", label: "Performance vendeurs", description: "Ventes, marges, clients actifs et visites par vendeur (un vendeur ne voit que la sienne).", legacy: ["amen:ops:objectives", "amen:ops:insights", "amen:ops:sell"], need: (ctx) => ctx.canSell || ctx.canInsights || ctx.canObjectives },
  { path: "/planning", key: "amen:ops:page-planning", label: "Planning des visites", description: "Proposer aux vendeurs les clients à voir.", legacy: ["amen:ops:planning"], need: (ctx) => ctx.canPlanning },
  { path: "/conseiller", key: "amen:ops:page-advisor", label: "Conseiller IA", description: "Calendrier de visites, achats conseillés, alertes, questions.", legacy: ["amen:ops:insights", "amen:ops:finance"], need: (ctx) => ctx.role === "ADMIN" || ctx.canInsights || ctx.canFinance },
  { path: "/indicateurs", key: "amen:ops:page-analyses", label: "Analyses", description: "Couverture, meilleurs clients et produits, crédits, voitures.", legacy: ["amen:ops:objectives", "amen:ops:insights", "amen:ops:finance"], need: (ctx) => ctx.canSell || ctx.canInsights || ctx.canObjectives || ctx.canFinance },
  { path: "/jour", key: "amen:ops:page-day", label: "Ma journée", description: "Programme du vendeur et opérations du jour.", legacy: ["amen:ops:sell"], need: (ctx) => ctx.canSell },
  { path: "/terrain", key: "amen:ops:page-sell", label: "Vendre (terrain)", description: "Écran de vente du vendeur, depuis la voiture.", legacy: ["amen:ops:sell"], need: (ctx) => ctx.canSell },
  { path: "/ventes/nouvelle", key: "amen:ops:page-office-sale", label: "Nouvelle pièce (bureau)", description: "BL ou facture saisis au bureau, en tableau.", legacy: ["amen:ops:finance", "amen:ops:objectives", "amen:ops:sell-invoice"], need: (ctx) => ctx.canSell && (ctx.canDelivery || ctx.canInvoice) },
  { path: "/ventes/avoir", key: "amen:ops:page-credit-note", label: "Avoir / retour", description: "Retour de marchandise et avoir client.", legacy: ["amen:ops:sell", "amen:ops:stock"], need: (ctx) => ctx.canSell || ctx.canStock },
  { path: "/sortie", key: "amen:ops:page-loading", label: "Chargement voiture", description: "Bon de sortie du dépôt et arrêté du soir.", legacy: ["amen:ops:stock", "amen:ops:van-load"], need: (ctx) => ctx.canStock || ctx.canVanLoad },
  { path: "/tournees", key: "amen:ops:page-tours", label: "Tournées", description: "Planifier et suivre les passages.", legacy: ["amen:ops:sell", "amen:ops:objectives"], need: (ctx) => ctx.canSell || ctx.canObjectives },
  { path: "/caisse", key: "amen:ops:page-shop", label: "Caisse magasin", description: "Vente au comptoir.", legacy: ["amen:ops:shop"], need: (ctx) => ctx.canSell && ctx.canShop },
  { path: "/clients", key: "amen:ops:page-clients", label: "Clients", description: "Fiches clients, plafonds, rythme de passage (portefeuille de chacun).", legacy: ["amen:ops:sell", "amen:ops:clients", "amen:ops:customer-edit", "amen:ops:finance"], need: any },
  { path: "/client", key: "amen:ops:page-clients", label: "Clients", description: "Fiche client.", legacy: [], need: any },
  { path: "/echeances", key: "amen:ops:page-credits", label: "Crédits & échéances", description: "Ce que doivent les clients, ce qu'on doit aux fournisseurs, retards.", legacy: ["amen:ops:sell", "amen:ops:finance", "amen:ops:purchases"], need: (ctx) => ctx.canSell || ctx.canFinance || ctx.canPurchases },
  { path: "/ventes", key: "amen:ops:page-sales", label: "Ventes & factures", description: "Liste des tickets, BL, factures et avoirs ; encaisser, facturer.", legacy: ["amen:ops:sell", "amen:ops:finance", "amen:ops:cash"], need: any },
  { path: "/stock", key: "amen:ops:page-stock", label: "Stock & articles", description: "Quantités par dépôt et voiture, articles, transferts.", legacy: ["amen:ops:stock", "amen:ops:sell"], need: (ctx) => ctx.canStock || ctx.canSell },
  { path: "/achats", key: "amen:ops:page-purchases", label: "Achats fournisseurs", description: "Factures, réceptions, fournisseurs, gratuités.", legacy: ["amen:ops:purchases", "amen:ops:stock"], need: (ctx) => ctx.canPurchases || ctx.canStock || ctx.canSell },
  { path: "/inventaires", key: "amen:ops:page-inventory", label: "Inventaires", description: "Contrôle de stock surprise (dépôt, magasin, voiture), écarts et ajustements.", legacy: ["amen:ops:inventory", "amen:ops:inventory-adjust"], need: (ctx) => ctx.canInventory || ctx.canInventoryAdjust },
  { path: "/detail", key: "amen:ops:page-web", label: "Dépôt web", description: "Stock réservé à la boutique en ligne.", legacy: ["amen:ops:stock"], need: (ctx) => ctx.canStock },
  { path: "/tresorerie", key: "amen:ops:page-treasury", label: "Caisse & banque", description: "Versements des vendeurs, banque, fournisseurs.", legacy: ["amen:ops:cash", "amen:ops:sell", "amen:ops:finance"], need: (ctx) => ctx.canCash || ctx.canSell },
  { path: "/compta", key: "amen:ops:page-accounting", label: "Comptabilité", description: "Charges, journal, résultat.", legacy: ["amen:ops:finance"], need: (ctx) => ctx.canFinance },
  { path: "/fiscal", key: "amen:ops:page-tax", label: "TVA & fiscalité", description: "Solde TVA, retenues, déclarations.", legacy: ["amen:ops:finance", "amen:ops:settings"], need: (ctx) => ctx.canFinance || ctx.canSettings },
  { path: "/rh", key: "amen:ops:page-hr", label: "Équipe & paie", description: "Employés, congés, primes, bulletins.", legacy: ["amen:ops:hr", "amen:ops:validate-bonus"], need: (ctx) => ctx.canHr || ctx.canValidateBonus },
  { path: "/utilisateurs", key: "amen:ops:page-users", label: "Utilisateurs", description: "Comptes, voitures, zones et emplacements.", legacy: ["amen:ops:users", "amen:ops:settings"], need: (ctx) => ctx.canUsers },
  { path: "/import", key: "amen:ops:page-import", label: "Import Excel", description: "Articles, clients, fournisseurs, stock, soldes.", legacy: ["amen:ops:stock", "amen:ops:settings", "amen:ops:purchases", "amen:ops:finance"], need: (ctx) => ctx.role === "ADMIN" || ctx.canStock || ctx.canSettings || ctx.canPurchases || ctx.canFinance },
  { path: "/reglages", key: "amen:ops:page-roles", label: "Rôles & droits", description: "Qui peut voir et faire quoi.", legacy: ["amen:ops:settings"], need: (ctx) => ctx.canSettings },
  { path: "/journal", key: "amen:ops:page-audit", label: "Journal sensible", description: "Droits, annulations, crédits, exports : qui a fait quoi.", legacy: ["amen:ops:audit"], need: (ctx) => ctx.canAudit },
  { path: "/voitures", key: "amen:ops:page-vehicles", label: "Parc véhicules", description: "Activité voitures (achat-revente).", legacy: ["amen:ops:stock"], need: (ctx) => ctx.role === "ADMIN" || ctx.canStock },
  { path: "/sourcing", key: "amen:ops:page-sourcing", label: "Sourcing", description: "Dossiers d'import.", legacy: ["amen:ops:purchases"], need: (ctx) => ctx.role === "ADMIN" || ctx.canPurchases },
]

/** Pages toujours ouvertes (son compte) ou protégées par leur propre contrôle (impressions de ses pièces). */
const OPEN_PREFIXES = ["/compte", "/fiscal/retenue/"]

/** Clés de page distinctes (pour le catalogue des droits). */
export const PAGE_PERMISSIONS = [...new Map(OPS_PAGES.map((page) => [page.key, page])).values()]

/** Règle de la page : l'entrée la plus précise qui correspond au chemin. */
export function pageOf(path: string): OpsPage | undefined {
  const clean = path.split("?")[0].replace(/\/+$/, "") || "/"
  let best: OpsPage | undefined
  for (const page of OPS_PAGES) {
    const match = page.path === "/" ? clean === "/" : clean === page.path || clean.startsWith(`${page.path}/`)
    if (match && (!best || page.path.length > best.path.length)) best = page
  }
  return best
}

function isOpen(path: string) {
  const clean = path.split("?")[0]
  // /ventes/<id>/print : impression d'une pièce, contrôlée par la page elle-même (le vendeur imprime les siennes).
  if (/^\/ventes\/[^/]+\/print/.test(clean)) return true
  return OPEN_PREFIXES.some((prefix) => clean === prefix.replace(/\/$/, "") || clean.startsWith(prefix))
}

/** Le compte peut-il ouvrir cette page (menu et adresse) ? Un retrait explicite l'emporte, même pour la Direction. */
export function canOpenPage(ctx: OpsContext, path: string) {
  if (isOpen(path)) return true
  const page = pageOf(path)
  if (!page) return true
  if (ctx.denied.includes(page.key)) return false
  const granted = ctx.role === "ADMIN" || ctx.keys.includes(page.key)
  return granted && page.need(ctx)
}

/** Première page ouverte à ce compte, pour l'accueil : tableau de bord, sinon sa journée, sinon la première permise. */
export function homeFor(ctx: OpsContext) {
  const order = ["/", "/jour", "/terrain", "/caisse", "/ventes", "/stock", "/achats", "/clients", "/tresorerie", "/compta", "/rh", ...OPS_PAGES.map((page) => page.path)]
  return order.find((path) => canOpenPage(ctx, path)) ?? "/compte"
}
