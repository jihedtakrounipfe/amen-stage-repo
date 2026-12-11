import { prisma } from "@/lib/prisma"
import { askJson } from "@/lib/ops/ai-read"
import { buildBrainFacts, factsFor, type BrainFacts } from "@/lib/ops/brain-data"
import { applyDecisions, buildWatch, loadDecisions, watchHistory, type Watch } from "@/lib/ops/watch"

/** Veille sans les anomalies justifiées ou reportées par la direction (l'IA ne les relance pas). */
async function watchForAi(): Promise<Watch & { decisions: Array<{ titre: string; etat: string; motif: string | null }> }> {
  const [watch, decisions] = await Promise.all([buildWatch(), loadDecisions()])
  const decided = applyDecisions(watch.anomalies, decisions)
  return {
    ...watch,
    anomalies: decided.filter((row) => row.etat === "active"),
    decisions: decided.filter((row) => row.etat !== "active").map((row) => ({ titre: row.titre, etat: row.etat, motif: row.decision?.reason ?? null })),
  }
}

/** Analyses IA sur demande : calendrier de visites par voiture, prévision d'achats, conseils stratégiques, question libre. */
/** Direction, pilotage et finance. */
export function canUseBrain(ctx: { role: string; canInsights: boolean; canFinance: boolean }) {
  return ctx.role === "ADMIN" || ctx.canInsights || ctx.canFinance
}

export type BrainKind = "CALENDRIER" | "ACHATS" | "STRATEGIE" | "ALERTES" | "TRESORERIE" | "QUESTION"
export type BrainMission = Exclude<BrainKind, "QUESTION">

export const BRAIN_TITLES: Record<BrainKind, string> = {
  CALENDRIER: "Calendrier de visites",
  ACHATS: "Prévision d’achats",
  STRATEGIE: "Conseils stratégiques",
  ALERTES: "Alertes et prévisions",
  TRESORERIE: "Trésorerie et échéances",
  QUESTION: "Question",
}

const SYSTEM = `Tu es le directeur commercial d'une société tunisienne de distribution (grande consommation et produits de commerce), avec 20 ans de terrain.
Le réseau : vente en tournée avec des voitures (un vendeur par voiture), clients surtout épiceries (hanout), superettes, grossistes et demi-grossistes, cafés et pâtisseries ; paiements en espèces, chèques, traites et crédit.
Tu connais le marché tunisien : saisonnalité (Ramadan, Aïd el-Fitr, Aïd el-Idha, rentrée scolaire, été et saison touristique, fin d'année), poids du crédit client et des impayés, dépendance aux fournisseurs, ruptures, hausses de prix, concurrence des grossistes, routes par délégation.

Règles :
- Tu t'appuies uniquement sur les chiffres fournis. Tu cites les chiffres qui justifient chaque conseil.
- Si une donnée manque ou est trop faible pour conclure, tu le dis simplement au lieu d'inventer.
- Tu reprends exactement les identifiants (id) fournis, sans en créer.
- Tu écris en français clair, court et concret, comme une note à ton équipe : pas de jargon, pas de généralités.
- Tu priorises : peu de points, les plus utiles d'abord.`

const str = (description: string) => ({ type: "string", description })
const num = (description: string) => ({ type: "number", description })
const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false })
const arr = (items: Record<string, unknown>, description?: string) => ({ type: "array", items, ...(description ? { description } : {}) })
const oneOf = (values: string[], description: string) => ({ type: "string", enum: values, description })

const SCHEMAS: Record<BrainMission, Record<string, unknown>> = {
  ALERTES: obj({
    resume: str("l'état de santé de l'activité en 2 phrases"),
    alertes: arr(
      obj({
        gravite: oneOf(["haute", "moyenne", "basse"], "gravité"),
        domaine: oneOf(["stock", "facturation", "caisse", "prix", "créances", "fournisseurs", "voitures", "ventes", "vendeur"], "domaine"),
        titre: str("titre court"),
        explication: str("ce qui se passe, chiffres à l'appui, et la cause probable"),
        action: str("ce qu'il faut faire, par qui, quand"),
      }),
      "alertes actuelles, regroupées et priorisées (pas de doublon)",
    ),
    previsions: arr(
      obj({
        horizon: oneOf(["7 jours", "30 jours", "90 jours"], "horizon"),
        sujet: str("ventes, trésorerie, stock, créances, fournisseur…"),
        prevision: str("ce qui va probablement arriver, chiffré"),
        signal: str("ce qui permet de le prévoir"),
        aFaire: str("comment s'y préparer"),
      }),
      "alertes futures : ce qui risque d'arriver si rien ne change",
    ),
    tendance: str("ce que montre l'évolution des derniers jours (instantanés gardés) : mieux, pareil, pire"),
  }),
  TRESORERIE: obj({
    resume: str("la trésorerie en 2 à 3 phrases : solde, semaine la plus tendue, tendance"),
    semainesTendues: arr(obj({ semaine: str("AAAA-MM-JJ (lundi)"), solde: num("solde prévu TND"), cause: str("pourquoi") })),
    recouvrement: arr(obj({ client: str("nom du client"), montant: num("TND"), priorite: oneOf(["haute", "moyenne", "basse"], "priorité"), conseil: str("comment récupérer (visite, traite, plan de paiement, arrêt du crédit)") }), "clients à relancer en premier"),
    fournisseurs: arr(obj({ fournisseur: str("nom"), conseil: str("payer d'abord, négocier un délai, échelonner…") })),
    actions: arr(obj({ action: str("action concrète"), effet: str("effet sur la trésorerie, chiffré si possible") }), "3 à 6 actions"),
    previsionCommentee: str("lecture de la prévision à 13 semaines et de sa fiabilité"),
  }),
  CALENDRIER: obj({
    resume: str("2 à 3 phrases : logique du calendrier, priorités de la période"),
    voitures: arr(
      obj({
        voitureId: str("id de la voiture"),
        voiture: str("nom de la voiture"),
        logique: str("une phrase : comment les secteurs sont répartis dans la semaine"),
        jours: arr(
          obj({
            date: str("AAAA-MM-JJ, parmi les jours ouvrés fournis"),
            secteur: str("délégation(s) ou secteur(s) du jour, regroupés pour limiter la route"),
            objectif: str("objectif du jour en une phrase (ex. relancer 3 clients inactifs, encaisser 2 traites)"),
            clients: arr(
              obj({
                clientId: str("id du client"),
                client: str("nom du client"),
                motif: str("pourquoi le voir ce jour-là, très court (ex. achète tous les 7 j, dernière visite il y a 12 j)"),
                priorite: oneOf(["haute", "normale"], "haute = à ne pas manquer"),
              }),
            ),
          }),
        ),
      }),
    ),
    alertes: arr(str("point d'attention sur le calendrier (client à risque, créance, jour férié, voiture surchargée)")),
  }),
  ACHATS: obj({
    resume: str("2 à 3 phrases : budget d'achat conseillé, urgences, tendance"),
    budgetEstimeTnd: num("total HT estimé des commandes conseillées"),
    commandes: arr(
      obj({
        articleId: str("id de l'article"),
        article: str("nom de l'article"),
        fournisseur: str("fournisseur conseillé (parmi ceux de l'article si connus)"),
        cartons: num("quantité conseillée en cartons"),
        quand: oneOf(["immédiat", "cette semaine", "sous 15 jours", "ce mois"], "moment de la commande"),
        urgence: oneOf(["haute", "moyenne", "basse"], "urgence"),
        raison: str("justification chiffrée courte (ventes 30 j, couverture, tendance, saison)"),
      }),
    ),
    aReduire: arr(obj({ articleId: str("id"), article: str("nom"), raison: str("stock dormant ou trop long, conseil (promotion, retour fournisseur, arrêt)") })),
    vigilanceFournisseurs: arr(obj({ fournisseur: str("nom"), point: str("dépendance, hausse de prix, dette échue, article sans autre fournisseur…") })),
  }),
  STRATEGIE: obj({
    resume: str("la situation en 3 phrases maximum, comme un directeur commercial à son patron"),
    constats: arr(obj({ titre: str("titre court"), constat: str("ce que disent les chiffres"), chiffre: str("le chiffre clé (ex. -12 % de CA, 38 % des achats chez un seul fournisseur)") })),
    risques: arr(
      obj({
        domaine: oneOf(["produit", "fournisseur", "client", "créances", "stock", "voitures", "marge"], "domaine"),
        titre: str("titre court"),
        detail: str("le risque et pourquoi"),
        gravite: oneOf(["haute", "moyenne", "basse"], "gravité"),
      }),
    ),
    opportunites: arr(obj({ titre: str("titre court"), detail: str("l'opportunité, avec le chiffre qui la montre") })),
    actions: arr(
      obj({
        action: str("action concrète, verbe à l'infinitif"),
        qui: str("qui la mène (direction, achats, chef des ventes, vendeur de la voiture X, finance)"),
        echeance: str("quand (cette semaine, sous 15 jours, ce mois…)"),
        impact: str("effet attendu, chiffré si possible"),
      }),
      "les prochaines étapes, 3 à 7, par ordre d'importance",
    ),
    surveiller: arr(str("indicateur ou point à suivre la semaine prochaine")),
  }),
}

const QUESTION_SCHEMA = obj({
  reponse: str("réponse claire en paragraphes courts ; listes avec des lignes commençant par « - » ; chiffres à l'appui"),
  actions: arr(obj({ action: str("action concrète"), pourquoi: str("justification courte") }), "0 à 5 actions conseillées"),
  donneesManquantes: str("ce qui manquerait pour mieux répondre, vide si rien"),
})

/** Jours ouvrés à venir (lundi à samedi), à partir de demain. */
export function workingDays(count: number, from = new Date()) {
  const days: Array<{ date: string; jour: string }> = []
  const cursor = new Date(from)
  while (days.length < count) {
    cursor.setDate(cursor.getDate() + 1)
    if (cursor.getDay() === 0) continue
    days.push({
      date: cursor.toLocaleDateString("fr-CA", { timeZone: "Africa/Tunis" }),
      jour: cursor.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis", weekday: "long" }),
    })
  }
  return days
}

/** Ce que la veille apporte à l'IA (anomalies, trésorerie, échéances, vendeurs, évolution gardée). */
function watchFor(watch: Watch & { decisions?: unknown[] }, history: Awaited<ReturnType<typeof watchHistory>>, full = false) {
  return {
    anomalies: watch.anomalies.slice(0, full ? 80 : 30),
    // Déjà traitées par la direction : à ne pas relancer comme alertes.
    dejaTraitees: watch.decisions ?? [],
    tresorerie: full ? watch.tresorerie : { soldeActuel: watch.tresorerie.soldeActuel, semaineLaPlusTendue: watch.tresorerie.semaineLaPlusTendue, prevision: watch.tresorerie.prevision },
    echeances: full
      ? watch.echeances
      : {
          clients: { enRetard: watch.echeances.clients.enRetard, sous7j: watch.echeances.clients.sous7j, sous30j: watch.echeances.clients.sous30j },
          fournisseurs: { enRetard: watch.echeances.fournisseurs.enRetard, sous7j: watch.echeances.fournisseurs.sous7j, sous30j: watch.echeances.fournisseurs.sous30j },
        },
    vendeurs: watch.vendeurs,
    evolution: history,
  }
}

function missionPrompt(kind: BrainMission, facts: BrainFacts, watch: Watch, history: Awaited<ReturnType<typeof watchHistory>>, note?: string) {
  const extra = note?.trim() ? `\n\nConsigne de la direction pour cette analyse : ${note.trim()}` : ""
  if (kind === "ALERTES") {
    return `Fais la revue des alertes de l'activité et annonce ce qui risque d'arriver.

Les anomalies ci-dessous sont calculées par des règles exactes : explique-les, regroupe-les, donne la cause probable et l'action. Ajoute ce que tu vois toi-même dans les chiffres (chute d'un article, client qui n'achète plus, vendeur en baisse, dépendance fournisseur, stock qui va manquer). Puis fais des prévisions à 7, 30 et 90 jours (ventes, trésorerie, stock, créances) en t'appuyant sur les tendances et l'évolution gardée.

Veille :
${JSON.stringify(watchFor(watch, history, true))}

Activité :
${JSON.stringify(factsFor(facts, ["kpis", "products", "suppliers", "vans"]))}${extra}`
  }
  if (kind === "TRESORERIE") {
    return `Analyse la trésorerie et les échéances, et dis comment éviter les semaines tendues.

La prévision à 13 semaines est calculée par l'application : solde actuel (caisse, espèces des vendeurs, banque) + échéances clients attendues (les créances en retard de plus de 60 jours ne sont pas comptées) − échéances fournisseurs − salaires estimés. Elle ne compte pas les ventes au comptant à venir ni les achats non encore saisis : tiens-en compte avec le rythme des derniers mois.

Veille :
${JSON.stringify(watchFor(watch, history, true))}

Activité :
${JSON.stringify(factsFor(facts, ["kpis"]))}${extra}`
  }
  if (kind === "CALENDRIER") {
    const days = workingDays(12)
    return `Prépare le calendrier de visites des 2 prochaines semaines, voiture par voiture.

Jours ouvrés à planifier : ${days.map((day) => `${day.jour} ${day.date}`).join(", ")}.
Pour chaque voiture : regroupe les clients par délégation / secteur pour limiter la route ; 10 à 25 clients par jour selon la densité ; respecte la fréquence de visite de chaque client (visiteTousLesJours, achatTousLesJours) ; place en priorité les clients en retard de visite, ceux qui achètent beaucoup, ceux qui n'achètent plus depuis longtemps (à relancer) et ceux qui ont une créance échue (encaissement). Un client n'apparaît pas deux fois dans la même semaine sauf s'il achète plus d'une fois par semaine. N'utilise que les clients de la voiture.

Données :
${JSON.stringify(factsFor(facts, ["vans", "customers"]))}${extra}`
  }
  if (kind === "ACHATS") {
    return `Prépare la prévision d'achats des 30 prochains jours, article par article.

Méthode : besoin = ventes attendues sur le délai de réapprovisionnement + 30 jours (selon ventes 30 j / 90 j, tendance et saison à venir en Tunisie), moins le stock (dépôt + voitures). Ne commande pas un article qui a plus de 45 jours de couverture. Arrondis en cartons. Signale les articles dormants ou en surstock à écouler, et les risques fournisseurs (dépendance, hausse du coût d'achat, dette échue, article sans autre fournisseur).

Données :
${JSON.stringify(factsFor(facts, ["kpis", "products", "suppliers"]))}${extra}`
  }
  return `Fais le point stratégique de l'activité commerciale et donne les prochaines étapes.

Regarde : évolution du CA et de la marge, articles moteurs et articles qui chutent, marge par article, créances et clients à risque, dépendance fournisseurs et hausses de coût, performance des voitures (CA, panier, visites sans vente), stock dormant, saison qui arrive en Tunisie.

Données :
${JSON.stringify(factsFor(facts, ["kpis", "products", "suppliers", "vans"]))}

Veille (anomalies, trésorerie, échéances, vendeurs) :
${JSON.stringify(watchFor(watch, history))}${extra}`
}

/** Garde seulement les clients et voitures connus (l'IA ne doit pas inventer d'identifiants). */
function cleanCalendar(data: Record<string, unknown>, facts: BrainFacts) {
  const vans = Array.isArray(data.voitures) ? (data.voitures as Array<Record<string, unknown>>) : []
  return {
    ...data,
    voitures: vans
      .filter((van) => facts.voitures.some((row) => row.id === van.voitureId))
      .map((van) => {
        const known = new Set(facts.voitures.find((row) => row.id === van.voitureId)?.clients.map((row) => row.id))
        const days = Array.isArray(van.jours) ? (van.jours as Array<Record<string, unknown>>) : []
        return { ...van, jours: days.map((day) => ({ ...day, clients: (Array.isArray(day.clients) ? (day.clients as Array<Record<string, unknown>>) : []).filter((client) => known.has(String(client.clientId))) })) }
      }),
  }
}

export async function runBrainMission(
  kind: BrainMission,
  userId: string,
  note?: string,
  target?: { id: string; question: string }
) {
  const [facts, watch, history] = await Promise.all([buildBrainFacts(), watchForAi(), watchHistory(30)])
  const { data, engine, model } = await askJson({ system: SYSTEM, prompt: missionPrompt(kind, facts, watch, history, note), schema: SCHEMAS[kind], maxTokens: kind === "CALENDRIER" ? 32000 : 16000 })
  const payload = kind === "CALENDRIER" ? cleanCalendar(data, facts) : data
  const saved = {
    kind,
    title: BRAIN_TITLES[kind],
    question: target?.question ?? (note?.trim() || null),
    payload: payload as object,
    engine,
    model,
    createdByUserId: userId,
  }
  if (target) return prisma.opsAiReport.update({ where: { id: target.id }, data: saved })
  return prisma.opsAiReport.create({ data: saved })
}

/** Détail d'un article, d'un fournisseur, d'un client ou d'une voiture visé par la question. */
export type BrainFocus = { productId?: string; supplierId?: string; customerId?: string; vanId?: string; sellerId?: string }

async function focusDetail(focus: BrainFocus, facts: BrainFacts, watch: Watch) {
  const detail: Record<string, unknown> = {}
  const since = new Date(Date.now() - 365 * 86_400_000)
  if (focus.productId) {
    const product = facts.articles.find((row) => row.id === focus.productId)
    const lines = await prisma.opsDocumentLine.findMany({
      where: { productId: focus.productId, document: { createdAt: { gte: since }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, NOT: { kind: "INVOICE", sourceDocumentId: { not: null } } } },
      select: { qty: true, packSize: true, unitHtMillimes: true, costMillimes: true, document: { select: { createdAt: true, customer: { select: { name: true, category: true } } } } },
    })
    const byMonth = new Map<string, { cartons: number; ca: number }>()
    const byCustomer = new Map<string, number>()
    const per = Math.max(1, product?.piecesParCarton ?? 1)
    for (const line of lines) {
      const key = line.document.createdAt.toISOString().slice(0, 7)
      const row = byMonth.get(key) ?? { cartons: 0, ca: 0 }
      row.cartons += (line.qty * line.packSize) / per
      row.ca += (line.qty * line.unitHtMillimes) / 1000
      byMonth.set(key, row)
      const name = line.document.customer ? `${line.document.customer.name} (${line.document.customer.category})` : "Comptoir"
      byCustomer.set(name, (byCustomer.get(name) ?? 0) + (line.qty * line.unitHtMillimes) / 1000)
    }
    const bought = await prisma.opsPurchaseLine.findMany({
      where: { productId: focus.productId, purchase: { createdAt: { gte: since } } },
      select: { qty: true, packSize: true, landedUnitMillimes: true, purchase: { select: { createdAt: true, supplier: { select: { name: true } } } } },
      orderBy: { purchase: { createdAt: "asc" } },
    })
    detail.article = {
      ...(product ?? { id: focus.productId }),
      ventesParMois: [...byMonth].sort().map(([mois, row]) => ({ mois, cartons: Math.round(row.cartons * 10) / 10, caHt: Math.round(row.ca) })),
      meilleursClients: [...byCustomer].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([client, caHt]) => ({ client, caHt: Math.round(caHt) })),
      achats: bought.map((line) => ({ date: line.purchase.createdAt.toISOString().slice(0, 10), fournisseur: line.purchase.supplier.name, cartons: Math.round(((line.qty * line.packSize) / per) * 10) / 10, coutCarton: Math.round((line.landedUnitMillimes * per) / Math.max(1, line.packSize)) / 1000 })),
    }
  }
  if (focus.supplierId) {
    const supplier = facts.fournisseurs.find((row) => row.id === focus.supplierId)
    const purchases = await prisma.opsPurchase.findMany({
      where: { supplierId: focus.supplierId, createdAt: { gte: since }, NOT: [{ docKind: "BR", invoicedById: { not: null } }, { docKind: "CHARGE" }] },
      select: { createdAt: true, htMillimes: true, landedMillimes: true, status: true, lines: { select: { product: { select: { name: true } }, qty: true } } },
      orderBy: { createdAt: "asc" },
    })
    detail.fournisseur = {
      ...(supplier ?? { id: focus.supplierId }),
      achats: purchases.map((row) => ({ date: row.createdAt.toISOString().slice(0, 10), montantHt: Math.round((row.htMillimes || row.landedMillimes) / 1000), statut: row.status, articles: row.lines.map((line) => line.product.name).slice(0, 8) })),
    }
  }
  if (focus.customerId) {
    const row = facts.voitures.flatMap((van) => van.clients.map((client) => ({ ...client, voiture: van.nom }))).find((client) => client.id === focus.customerId)
    const docs = await prisma.opsDocument.findMany({
      where: { customerId: focus.customerId, createdAt: { gte: since }, status: { not: "CANCELLED" } },
      select: { kind: true, number: true, createdAt: true, htMillimes: true, totalMillimes: true, paidMillimes: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    })
    const customer = await prisma.opsCustomer.findUnique({ where: { id: focus.customerId }, select: { name: true, category: true, delegation: true, governorate: true, creditLimitMillimes: true, paymentDays: true, rating: true } })
    detail.client = { ...(customer ?? {}), ...(row ?? {}), pieces: docs.map((doc) => ({ type: doc.kind, numero: doc.number, date: doc.createdAt.toISOString().slice(0, 10), ht: Math.round(doc.htMillimes / 1000), reste: Math.round((doc.totalMillimes - doc.paidMillimes) / 1000) })) }
  }
  if (focus.vanId) detail.voiture = facts.voitures.find((van) => van.id === focus.vanId) ?? null
  if (focus.sellerId) {
    const user = await prisma.user.findUnique({ where: { id: focus.sellerId }, select: { name: true, email: true } })
    const name = user?.name || user?.email?.split("@")[0] || ""
    const vans = await prisma.opsLocation.findMany({ where: { kind: "VAN", sellerUserId: focus.sellerId }, select: { id: true } })
    detail.vendeur = {
      ...(watch.vendeurs.find((row) => row.vendeur === name) ?? { vendeur: name, remarque: "aucune vente sur 90 jours" }),
      anomalies: watch.anomalies.filter((row) => row.vendeur === name),
      voitures: facts.voitures.filter((van) => vans.some((row) => row.id === van.id)).map((van) => ({ ...van, clients: van.clients.slice(0, 40) })),
    }
  }
  return detail
}

export async function askBrain(question: string, userId: string, focus: BrainFocus = {}) {
  const text = question.trim()
  if (text.length < 4) throw new Error("Écrivez votre question")
  if (text.length > 2000) throw new Error("Question trop longue (2 000 caractères au plus)")
  const [facts, watch, history] = await Promise.all([buildBrainFacts({ customersPerVan: 40, productLimit: 120 }), watchForAi(), watchHistory(30)])
  const detail = await focusDetail(focus, facts, watch)
  const prompt = `Question de la direction : ${text}

${Object.keys(detail).length ? `Élément visé (détail sur 12 mois) :\n${JSON.stringify(detail)}\n\n` : ""}Vue d'ensemble de l'activité :
${JSON.stringify(factsFor(facts, ["kpis", "products", "suppliers", "vans"]))}

Veille (anomalies, trésorerie et prévision, échéances clients et fournisseurs, vendeurs, évolution gardée) :
${JSON.stringify(watchFor(watch, history, true))}`
  const { data, engine, model } = await askJson({ system: SYSTEM, prompt, schema: QUESTION_SCHEMA, maxTokens: 12000 })
  return prisma.opsAiReport.create({
    data: { kind: "QUESTION", title: text.slice(0, 120), question: text, payload: { ...data, focus } as object, engine, model, createdByUserId: userId },
  })
}
