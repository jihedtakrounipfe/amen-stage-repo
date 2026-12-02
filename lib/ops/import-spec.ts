/**
 * Import Excel de démarrage — définitions et contrôles purs (sans base de données).
 * Chaque type d'import a ses colonnes (avec des noms alternatifs acceptés), et chaque ligne
 * est convertie et vérifiée avant tout enregistrement.
 */

export const IMPORT_KINDS = ["articles", "clients", "fournisseurs", "stock", "soldes-clients", "soldes-fournisseurs"] as const
export type ImportKind = (typeof IMPORT_KINDS)[number]

export type ImportColumn = {
  key: string
  label: string
  required?: boolean
  aliases?: string[]
  hint?: string
  example?: string
}

export const IMPORT_SPECS: Record<ImportKind, { title: string; description: string; columns: ImportColumn[] }> = {
  articles: {
    title: "Articles",
    description: "Une ligne par article. La référence sert de clé : un article déjà connu est mis à jour.",
    columns: [
      { key: "sku", label: "Référence", required: true, aliases: ["ref", "reference", "code article", "sku", "code"], example: "EAU-15" },
      { key: "name", label: "Désignation", required: true, aliases: ["nom", "article", "libelle", "designation"], example: "Eau minérale 1,5 L" },
      { key: "barcode", label: "Code-barres", aliases: ["ean", "code barre", "codebarre", "code-barres"], example: "6191234567890" },
      { key: "activity", label: "Activité", aliases: ["famille", "categorie", "activite"], hint: "Gros alimentaire, Gros autres produits, Importation, Détail", example: "Gros alimentaire" },
      { key: "vat", label: "TVA %", aliases: ["tva", "taux tva", "tva (%)"], hint: "19, 13, 7 ou 0", example: "19" },
      { key: "sell", label: "Prix gros HT", required: true, aliases: ["prix gros", "prix de gros", "prix vente", "prix de vente ht", "pv ht"], example: "0,650" },
      { key: "semi", label: "Prix semi-gros HT", aliases: ["prix semi gros", "semi-gros", "demi gros"], example: "0,620" },
      { key: "shop", label: "Prix magasin HT", aliases: ["prix magasin", "prix detail", "prix client final", "prix public ht"], example: "0,750" },
      { key: "cost", label: "Prix de revient HT", aliases: ["prix achat", "prix d'achat", "cout", "prix revient", "pa ht"], example: "0,520" },
      { key: "per", label: "Pièces par carton", aliases: ["colisage", "pcb", "unites par carton", "pieces par carton", "conditionnement", "nb pieces"], hint: "1 ou vide = vendu tel quel. Les prix sont alors ceux du carton.", example: "6" },
      { key: "unitBarcode", label: "Code-barres pièce", aliases: ["ean piece", "code barre unite", "code barre piece", "ean unite"], hint: "Si l’article se vend aussi à la pièce" },
    ],
  },
  clients: {
    title: "Clients",
    description: "Une ligne par point de vente. Un client déjà connu (même matricule, même téléphone ou même nom) est mis à jour.",
    columns: [
      { key: "name", label: "Nom du commerce", required: true, aliases: ["nom", "client", "raison sociale", "enseigne"], example: "Épicerie Ben Salah" },
      { key: "category", label: "Type", aliases: ["type client", "categorie"], hint: "Grossiste, Demi-grossiste, Superette, Détaillant, Épicerie, Café, Hôtel…", example: "Épicerie" },
      { key: "phone", label: "Téléphone", aliases: ["tel", "gsm", "mobile", "telephone"], example: "98123456" },
      { key: "governorate", label: "Gouvernorat", aliases: ["gouvernorat", "region"], example: "Tozeur" },
      { key: "delegation", label: "Délégation", aliases: ["delegation", "ville", "localite"], example: "Nefta" },
      { key: "sector", label: "Secteur", aliases: ["zone", "secteur"], hint: "Nom d’un secteur déjà créé", example: "Secteur 1" },
      { key: "address", label: "Adresse", aliases: ["adresse", "repere"] },
      { key: "taxId", label: "Matricule fiscal", aliases: ["mf", "matricule", "identifiant fiscal"] },
      { key: "cin", label: "CIN", aliases: ["cin", "carte identite"] },
      { key: "managerName", label: "Nom et prénom gérant", aliases: ["gerant", "nom gerant", "nom et prenom", "nom prenom", "nom et prenom gerant", "prenom gerant", "prenom"] },
      { key: "nickname", label: "Surnom", aliases: ["surnom", "pseudo"] },
      { key: "creditLimit", label: "Plafond crédit TND", aliases: ["plafond", "plafond credit", "credit max"] },
      { key: "paymentDays", label: "Délai paiement (jours)", aliases: ["delai", "delai paiement", "echeance jours"] },
      { key: "seller", label: "Vendeur (e-mail)", aliases: ["vendeur", "commercial", "email vendeur"] },
      { key: "lat", label: "Latitude", aliases: ["lat", "latitude"] },
      { key: "lng", label: "Longitude", aliases: ["lng", "lon", "longitude"] },
      { key: "withholding", label: "Retient la RS (oui/non)", aliases: ["rs", "retenue", "retenue a la source"] },
    ],
  },
  fournisseurs: {
    title: "Fournisseurs",
    description: "Une ligne par fournisseur. Un fournisseur déjà connu (même matricule ou même nom) est mis à jour.",
    columns: [
      { key: "name", label: "Nom", required: true, aliases: ["fournisseur", "raison sociale", "nom fournisseur"], example: "Société des Eaux du Sud" },
      { key: "taxId", label: "Matricule fiscal", aliases: ["mf", "matricule"] },
      { key: "phone", label: "Téléphone", aliases: ["tel", "telephone", "gsm"] },
      { key: "contactName", label: "Contact", aliases: ["contact", "interlocuteur"] },
      { key: "address", label: "Adresse", aliases: ["adresse"] },
      { key: "governorate", label: "Gouvernorat", aliases: ["gouvernorat"] },
      { key: "delegation", label: "Délégation", aliases: ["delegation", "ville"] },
      { key: "regime", label: "Régime fiscal", aliases: ["regime", "regime fiscal"], hint: "Réel, Forfaitaire, Exonéré, Étranger", example: "Réel" },
      { key: "paymentDays", label: "Délai paiement (jours)", aliases: ["delai", "delai paiement"] },
      { key: "currency", label: "Devise", aliases: ["devise", "monnaie"], example: "TND" },
    ],
  },
  stock: {
    title: "Stock d’ouverture",
    description: "La quantité réelle de chaque article dans chaque dépôt ou voiture au démarrage. Elle remplace la quantité actuelle.",
    columns: [
      { key: "sku", label: "Référence", required: true, aliases: ["ref", "reference", "code article", "sku"], example: "EAU-15" },
      { key: "location", label: "Emplacement", required: true, aliases: ["depot", "magasin", "voiture", "emplacement"], hint: "Nom exact du dépôt ou de la voiture", example: "Dépôt Gafsa" },
      { key: "cartons", label: "Cartons", aliases: ["nb cartons", "colis", "qte cartons"], hint: "Cartons pleins (articles vendus au carton)", example: "40" },
      { key: "qty", label: "Pièces", aliases: ["qte", "quantite", "stock", "unites", "pieces"], hint: "Pièces (en plus des cartons, ou toute la quantité)", example: "0" },
      { key: "cost", label: "Prix de revient HT", aliases: ["prix achat", "cout", "prix revient"], hint: "Facultatif : met à jour le prix de revient" },
    ],
  },
  "soldes-clients": {
    title: "Soldes clients",
    description: "Ce que chaque client vous doit au démarrage (une ligne par facture ou un total par client). N’entre ni dans le chiffre d’affaires ni dans la TVA.",
    columns: [
      { key: "customer", label: "Client", required: true, aliases: ["client", "nom client", "nom du commerce"], hint: "Nom, téléphone ou matricule d’un client importé", example: "Épicerie Ben Salah" },
      { key: "amount", label: "Montant dû TTC", required: true, aliases: ["montant", "solde", "reste", "du"], example: "245,500" },
      { key: "date", label: "Date", aliases: ["date facture", "date"], hint: "jj/mm/aaaa", example: "15/10/2026" },
      { key: "due", label: "Échéance", aliases: ["echeance", "date echeance"], hint: "jj/mm/aaaa" },
      { key: "reference", label: "Référence", aliases: ["facture", "numero", "n facture", "piece"] },
    ],
  },
  "soldes-fournisseurs": {
    title: "Dettes fournisseurs",
    description: "Ce que vous devez à chaque fournisseur au démarrage. N’entre ni dans les achats du mois ni dans la TVA déductible.",
    columns: [
      { key: "supplier", label: "Fournisseur", required: true, aliases: ["fournisseur", "nom fournisseur"], hint: "Nom ou matricule d’un fournisseur importé", example: "Société des Eaux du Sud" },
      { key: "amount", label: "Montant dû TTC", required: true, aliases: ["montant", "solde", "reste", "du"], example: "4 200,000" },
      { key: "date", label: "Date", aliases: ["date facture", "date"], hint: "jj/mm/aaaa" },
      { key: "due", label: "Échéance", aliases: ["echeance", "date echeance"], hint: "jj/mm/aaaa" },
      { key: "reference", label: "Référence facture", aliases: ["facture", "numero", "n facture", "reference"] },
    ],
  },
}

export function isImportKind(value: unknown): value is ImportKind {
  return IMPORT_KINDS.includes(value as ImportKind)
}

/** En-tête comparable : sans accents, sans casse, sans ponctuation. */
export function foldHeader(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[*’']/g, " ")
    .replace(/[^a-z0-9%()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Associe chaque colonne du fichier à une colonne connue (nom exact ou alternatif). */
export function mapHeaders(kind: ImportKind, headers: string[]) {
  const columns = IMPORT_SPECS[kind].columns
  const mapping: Record<string, number> = {}
  headers.forEach((header, index) => {
    const folded = foldHeader(header)
    if (!folded) return
    const column = columns.find((col) => foldHeader(col.label) === folded || (col.aliases ?? []).some((alias) => foldHeader(alias) === folded))
    if (column && mapping[column.key] === undefined) mapping[column.key] = index
  })
  const missing = columns.filter((col) => col.required && mapping[col.key] === undefined).map((col) => col.label)
  return { mapping, missing }
}

/** Montant ou nombre tel qu'on l'écrit en Tunisie : « 1 234,500 », « 1.234,5 », « 0,650 », « 12 % ». */
export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (value == null) return null
  let text = String(value).replace(/[\s  ]/g, "").replace(/(tnd|dt|%)$/i, "")
  if (!text) return null
  if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".")
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

/** Date jj/mm/aaaa, aaaa-mm-jj ou date Excel. Renvoie une date à midi (heure de Tunis ≈ UTC+1). */
export function parseDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === "number" && value > 20000 && value < 80000) {
    // Numéro de série Excel (jours depuis le 30/12/1899).
    return new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86_400_000 + 11 * 3_600_000)
  }
  if (value == null) return null
  const text = String(value).trim()
  let match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (match) {
    const year = Number(match[3].length === 2 ? `20${match[3]}` : match[3])
    const date = new Date(Date.UTC(year, Number(match[2]) - 1, Number(match[1]), 11))
    return date.getUTCMonth() === Number(match[2]) - 1 ? date : null
  }
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 11))
  return null
}

export function parseYesNo(value: unknown): boolean {
  return /^(oui|o|yes|y|1|x|vrai|true)$/i.test(String(value ?? "").trim())
}

export function textOf(value: unknown, max = 191): string | null {
  if (value == null) return null
  const text = String(value).trim()
  return text ? text.slice(0, max) : null
}

/** Lit un fichier CSV (séparateur ; ou , détecté, guillemets acceptés). */
export function parseCsv(content: string): string[][] {
  const text = content.replace(/^﻿/, "")
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ""
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ","
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === delimiter) {
      row.push(cell)
      cell = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else cell += char
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""))
}
