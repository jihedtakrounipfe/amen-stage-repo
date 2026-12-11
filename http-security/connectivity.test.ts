import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { assertDisposableTarget, LIVE_MYSQL_ENABLED, openDisposableConnection } from "./connection-gate"
import { HTTP_READ_QUERIES, readHttpConnectivity } from "./read-probe"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

function containerPassword(): string {
  const result = spawnSync(
    "docker",
    ["inspect", "fyp-http-mysql", "--format", "{{range .Config.Env}}{{println .}}{{end}}"],
    { encoding: "utf8" },
  )
  if (result.status !== 0) throw new Error("Conteneur fyp-http-mysql illisible.")
  const line = result.stdout.split(/\r?\n/).find((item) => item.startsWith("MYSQL_PASSWORD="))
  const password = line?.slice("MYSQL_PASSWORD=".length) ?? ""
  if (!password) throw new Error("Identifiant HTTP absent du conteneur.")
  return password
}

function httpUrl(password: string): string {
  return `mysql://fyp_http:${encodeURIComponent(password)}@127.0.0.1:3308/fyp_engineering_http`
}

test("la lecture HTTP n autorise que trois requetes et passe par les gardes", () => {
  const source = readFileSync(path.join(root, "http-security", "read-probe.ts"), "utf8")
  assert.equal(LIVE_MYSQL_ENABLED, false)
  assert.deepEqual(HTTP_READ_QUERIES, ["SELECT 1", "SELECT DATABASE()", "SELECT CURRENT_USER()"])
  for (const word of ["INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "CREATE", "TRUNCATE", "GRANT", "$executeRaw"]) {
    assert.equal(source.includes(word), false, word)
  }
  const databaseGuard = source.indexOf("assertHttpTestDatabase")
  const connectionGuard = source.indexOf("assertDisposableTarget")
  const client = source.indexOf("new PrismaClient")
  assert.equal(databaseGuard >= 0 && databaseGuard < connectionGuard && connectionGuard < client, true)
})

test("une cible d ingenierie est refusee avant toute connexion", async () => {
  await assert.rejects(
    () => readHttpConnectivity("mysql://fyp_http:unused@127.0.0.1:3307/fyp_engineering_http"),
    /Port 3307 refusé/,
  )
  await assert.rejects(
    () => readHttpConnectivity("mysql://fyp_http:unused@mysql:3306/fyp_engineering_http"),
    /Cible Compose refusée/,
  )
})

test("SELECT 1, la base et l utilisateur du serveur HTTP", async () => {
  const password = containerPassword()
  const url = httpUrl(password)
  const target = assertDisposableTarget(url)
  assert.equal(target.host, "127.0.0.1")
  assert.equal(target.port, "3308")
  assert.equal(target.database, "fyp_engineering_http")
  assert.equal(target.user, "fyp_http")
  assert.throws(() => openDisposableConnection(url), /Connexion MySQL interdite avant validation/)

  let probe: Awaited<ReturnType<typeof readHttpConnectivity>>
  try {
    probe = await readHttpConnectivity(url)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(message.split(password).join("[masque]").replace(/mysql:\/\/[^@\s]+@/g, "mysql://[masque]@"))
  }

  assert.equal(probe.one, 1)
  assert.equal(probe.database, "fyp_engineering_http")
  assert.equal(probe.user.startsWith("fyp_http@"), true)
  assert.equal(JSON.stringify(probe).includes(password), false)
  console.log(JSON.stringify({ one: probe.one, database: probe.database, user: probe.user }))
})
