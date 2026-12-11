export type LocalDatabaseTarget = {
  protocol: "mysql"
  host: string
  port: string
  database: string
  user: string
}

const ALLOWED = [
  { host: "mysql", port: "3306" },
  { host: "127.0.0.1", port: "3307" },
]

const ALLOWED_DATABASES = new Set(["fyp_engineering", "fyp_engineering_http"])

export function parseDatabaseTarget(raw: string | undefined): LocalDatabaseTarget {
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
  if (/amenglobal|vercel|tritonis|\.tn$|\.com$|\.ca$/.test(host)) {
    throw new Error(`Hôte refusé : ${host}.`)
  }
  const allowed = ALLOWED.some((item) => item.host === host && item.port === port)
  if (!allowed || !ALLOWED_DATABASES.has(database) || user !== "fyp_engineering") {
    throw new Error(`Cible refusée : ${user}@${host}:${port}/${database}.`)
  }
  return { protocol: "mysql", host, port, database, user }
}
