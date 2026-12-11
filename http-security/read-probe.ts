import type { PrismaClient } from "@prisma/client"
import { assertHttpTestDatabase } from "./database-guard"
import { assertDisposableTarget, LIVE_MYSQL_ENABLED } from "./connection-gate"

export const HTTP_READ_QUERIES = ["SELECT 1", "SELECT DATABASE()", "SELECT CURRENT_USER()"] as const

export type HttpReadProbe = {
  one: number
  database: string
  user: string
}

export async function readHttpConnectivity(raw: string | undefined): Promise<HttpReadProbe> {
  if (LIVE_MYSQL_ENABLED !== false) {
    throw new Error("Le garde de cycle de vie ne doit pas etre ouvert.")
  }
  const guarded = assertHttpTestDatabase(raw)
  const disposable = assertDisposableTarget(raw)
  if (
    guarded.host !== disposable.host ||
    guarded.port !== disposable.port ||
    guarded.user !== disposable.user ||
    guarded.database !== disposable.database
  ) {
    throw new Error("Cible HTTP refusee : les gardes divergent.")
  }

  const { PrismaClient } = await import("@prisma/client")
  const client = new PrismaClient({
    datasources: { db: { url: raw } },
    log: [],
    errorFormat: "minimal",
  })
  try {
    const one = valueOf(await query(client, "SELECT 1"))
    const database = valueOf(await query(client, "SELECT DATABASE()"))
    const user = valueOf(await query(client, "SELECT CURRENT_USER()"))
    if (typeof database !== "string" || typeof user !== "string") {
      throw new Error("Resultat inattendu.")
    }
    return { one: typeof one === "bigint" ? Number(one) : Number(one), database, user }
  } finally {
    await client.$disconnect()
  }
}

async function query(client: PrismaClient, sql: (typeof HTTP_READ_QUERIES)[number]) {
  if (!HTTP_READ_QUERIES.includes(sql)) {
    throw new Error("Requete refusee.")
  }
  return client.$queryRawUnsafe(sql)
}

function valueOf(rows: unknown): string | number | bigint {
  if (!Array.isArray(rows) || rows.length !== 1 || rows[0] === null || typeof rows[0] !== "object") {
    throw new Error("Resultat inattendu.")
  }
  const values = Object.values(rows[0] as Record<string, unknown>)
  if (values.length !== 1) throw new Error("Resultat inattendu.")
  const value = values[0]
  if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") return value
  throw new Error("Resultat inattendu.")
}
