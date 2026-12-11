import type { LocalDatabaseTarget } from "../lib/catalog-import/local-database"

export const HTTP_TEST_HOST = "127.0.0.1"
export const HTTP_TEST_PORT = "3308"
export const HTTP_TEST_USER = "fyp_http"
export const HTTP_TEST_DATABASE = "fyp_engineering_http"

const REFUSED_HOST = /amenglobal|vercel|tritonis|\.tn$|\.com$|\.ca$/

/**
 * Cible exclusive des tests HTTP.
 * Le garde des imports reste inchangé : il refuse ce port et cet utilisateur.
 * Aucune connexion n'est ouverte.
 */
export function assertHttpTestDatabase(raw: string | undefined): LocalDatabaseTarget {
  if (!raw || !raw.startsWith("mysql:")) {
    throw new Error("DATABASE_URL absente ou protocole inattendu.")
  }
  let parsed: URL
  try {
    parsed = new URL(raw.replace(/^mysql:/, "http:"))
  } catch {
    throw new Error("DATABASE_URL illisible.")
  }
  const host = parsed.hostname.toLowerCase()
  const port = parsed.port || "3306"
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""))
  const user = decodeURIComponent(parsed.username)
  if (REFUSED_HOST.test(host)) {
    throw new Error(`Hôte refusé : ${host}.`)
  }
  if (host === "127.0.0.1" && port === "3307") {
    throw new Error("Port 3307 refusé : serveur d'ingénierie.")
  }
  if (host === "mysql" && port === "3306") {
    throw new Error("Cible Compose refusée pour une opération HTTP.")
  }
  if (host !== HTTP_TEST_HOST || port !== HTTP_TEST_PORT || user !== HTTP_TEST_USER || database !== HTTP_TEST_DATABASE) {
    throw new Error(`Cible HTTP refusée : ${user}@${host}:${port}/${database}.`)
  }
  return { protocol: "mysql", host, port, database, user }
}
