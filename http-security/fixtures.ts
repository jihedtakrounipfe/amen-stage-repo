/**
 * Donnees de fixtures. Aucune ecriture et aucune connexion.
 * L'URL de fichier reste sur un port local ferme : le telechargement reel
 * devra passer par la barriere reseau, jamais par un hebergeur externe.
 */

export const FIXTURE_FILE_URL = "http://127.0.0.1:9/fixture-document"

export type FixtureUser = {
  id: string
  email: string
  name: string
  role: "ADMIN" | "CLIENT"
}

export type FixtureDocument = {
  id: string
  businessUnit: "AMEN"
  type: "OTHER"
  name: string
  url: string
  mimeType: "text/plain"
  visibility: "PRIVATE" | "COMPANY"
  userId: string
  folderId: null
}

export type FixtureShare = {
  id: string
  documentId: string
  publicToken: string
  isPublic: true
  passwordPlain: string | null
  expiresAt: string | null
  downloadLimit: number | null
  downloadCount: 0
  createdById: string
  permission: "VIEW"
}

export type HttpScenario = {
  id: string
  handler: string
  database: boolean
  session: "aucune" | "proprietaire" | "autre" | "admin"
  rows: Array<"users" | "documents" | "document_shares">
  external: Array<"auth" | "fetch" | "anthropic" | "gemini" | "blob">
}

export const fixtureUsers = {
  owner: { id: "http-user-owner", email: "owner.http@example.test", name: "Proprietaire HTTP", role: "CLIENT" },
  other: { id: "http-user-other", email: "other.http@example.test", name: "Autre HTTP", role: "CLIENT" },
  admin: { id: "http-user-admin", email: "admin.http@example.test", name: "Admin HTTP", role: "ADMIN" },
} satisfies Record<string, FixtureUser>

export const fixtureDocuments = {
  privateOwned: {
    id: "http-doc-private",
    businessUnit: "AMEN",
    type: "OTHER",
    name: "prive.txt",
    url: FIXTURE_FILE_URL,
    mimeType: "text/plain",
    visibility: "PRIVATE",
    userId: fixtureUsers.owner.id,
    folderId: null,
  },
  company: {
    id: "http-doc-company",
    businessUnit: "AMEN",
    type: "OTHER",
    name: "societe.txt",
    url: FIXTURE_FILE_URL,
    mimeType: "text/plain",
    visibility: "COMPANY",
    userId: fixtureUsers.owner.id,
    folderId: null,
  },
} satisfies Record<string, FixtureDocument>

const sharePassword = "mot-de-passe-partage"

export const fixtureShares = {
  publicOpen: share("http-share-public", "jeton-public-http", fixtureDocuments.company.id, null, null, null),
  expired: share("http-share-expired", "jeton-expire-http", fixtureDocuments.company.id, null, "2000-01-01T00:00:00.000Z", null),
  password: share("http-share-password", "jeton-secret-http", fixtureDocuments.company.id, sharePassword, null, null),
  quota: share("http-share-quota", "jeton-quota-http", fixtureDocuments.company.id, null, null, 1),
} satisfies Record<string, FixtureShare>

export const HTTP_SCENARIOS: HttpScenario[] = [
  { id: "document-prive-proprietaire", handler: "app/api/documents/[id]/download/route.ts", database: true, session: "proprietaire", rows: ["users", "documents"], external: ["auth", "fetch"] },
  { id: "document-prive-autre-utilisateur", handler: "app/api/documents/[id]/download/route.ts", database: true, session: "autre", rows: ["users", "documents"], external: ["auth"] },
  { id: "document-client-et-admin", handler: "app/api/documents/[id]/download/route.ts", database: true, session: "admin", rows: ["users", "documents"], external: ["auth", "fetch"] },
  { id: "telechargement-sans-session", handler: "app/api/documents/[id]/download/route.ts", database: false, session: "aucune", rows: [], external: ["auth"] },
  { id: "partage-public-valide", handler: "app/api/share/[token]/download/route.ts", database: true, session: "aucune", rows: ["users", "documents", "document_shares"], external: ["fetch"] },
  { id: "partage-expire", handler: "app/api/share/[token]/download/route.ts", database: true, session: "aucune", rows: ["users", "documents", "document_shares"], external: [] },
  { id: "partage-protege-mot-de-passe", handler: "app/api/share/[token]/download/route.ts", database: true, session: "aucune", rows: ["users", "documents", "document_shares"], external: [] },
  { id: "quota-telechargement", handler: "app/api/share/[token]/download/route.ts", database: true, session: "aucune", rows: ["users", "documents", "document_shares"], external: ["fetch"] },
  { id: "quota-deux-telechargements-concurrents", handler: "app/api/share/[token]/download/route.ts", database: true, session: "aucune", rows: ["users", "documents", "document_shares"], external: ["fetch"] },
  { id: "cron-secret-invalide", handler: "app/api/ops/cron/watch/route.ts", database: false, session: "aucune", rows: [], external: ["anthropic", "gemini"] },
  { id: "ops-bearer-invalide", handler: "app/api/ops/insights/route.ts", database: false, session: "aucune", rows: [], external: ["auth"] },
]

function share(
  id: string,
  publicToken: string,
  documentId: string,
  passwordPlain: string | null,
  expiresAt: string | null,
  downloadLimit: number | null,
): FixtureShare {
  return {
    id,
    documentId,
    publicToken,
    isPublic: true,
    passwordPlain,
    expiresAt,
    downloadLimit,
    downloadCount: 0,
    createdById: fixtureUsers.owner.id,
    permission: "VIEW",
  }
}
