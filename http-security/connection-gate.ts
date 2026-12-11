import { assertHttpTestDatabase, HTTP_TEST_DATABASE, HTTP_TEST_HOST, HTTP_TEST_PORT, HTTP_TEST_USER } from "./database-guard"
import type { LocalDatabaseTarget } from "../lib/catalog-import/local-database"

/**
 * Restera faux tant que la creation de fyp_engineering_http n'est pas validee.
 * Les fonctions de cycle de vie s'arretent avant tout client de base.
 */
export const LIVE_MYSQL_ENABLED = false

export const DISPOSABLE_LIFECYCLE = [
  "verifier la cible",
  "creer la base si elle est absente",
  "pousser le schema sur cette base seule",
  "inserer les fixtures",
  "executer les handlers",
  "vider les fixtures",
  "detruire la base",
] as const

const EXTERNAL_ENV = [
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "BLOB_READ_WRITE_TOKEN",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
] as const

export function assertExternalServicesAbsent(env: Record<string, string | undefined>): void {
  const present = EXTERNAL_ENV.filter((key) => typeof env[key] === "string" && env[key].trim() !== "")
  if (present.length > 0) {
    throw new Error(`Services externes presents : ${present.join(", ")}.`)
  }
}

export function assertDisposableTarget(raw: string | undefined): LocalDatabaseTarget {
  const target = assertHttpTestDatabase(raw)
  if (
    target.port === "3307" ||
    target.host === "mysql" ||
    target.user === "fyp_engineering" ||
    target.database === "fyp_engineering" ||
    target.host !== HTTP_TEST_HOST ||
    target.port !== HTTP_TEST_PORT ||
    target.user !== HTTP_TEST_USER ||
    target.database !== HTTP_TEST_DATABASE
  ) {
    throw new Error(`Cible destructive refusée : ${target.user}@${target.host}:${target.port}/${target.database}.`)
  }
  return target
}

export function openDisposableConnection(raw: string | undefined): never {
  assertDisposableTarget(raw)
  if (!LIVE_MYSQL_ENABLED) {
    throw new Error("Connexion MySQL interdite avant validation.")
  }
  throw new Error("Connexion MySQL non branchee.")
}

export function createDisposableSchema(raw: string | undefined): never {
  openDisposableConnection(raw)
}

export function seedDisposableFixtures(raw: string | undefined): never {
  openDisposableConnection(raw)
}

export function resetDisposableFixtures(raw: string | undefined): never {
  openDisposableConnection(raw)
}

export function destroyDisposableDatabase(raw: string | undefined): never {
  openDisposableConnection(raw)
}
