import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { assertHttpTestDatabase } from "./database-guard"
import { parseDatabaseTarget } from "../lib/catalog-import/local-database"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const runner = path.join(root, "scripts", "run-http-security-tests.mjs")
const password = "mot-de-passe-http-test"

function url(database: string, host: string, port: string, user = "fyp_engineering", protocol = "mysql") {
  return `${protocol}://${user}:${password}@${host}:${port}/${database}`
}

function runRunner(databaseUrl?: string) {
  const env = { ...process.env }
  if (databaseUrl === undefined) delete env.DATABASE_URL
  else env.DATABASE_URL = databaseUrl
  return spawnSync(process.execPath, [runner], { cwd: root, encoding: "utf8", env })
}

test("une URL absente ou illisible est refusee", () => {
  assert.throws(() => assertHttpTestDatabase(undefined), /absente/)
  assert.throws(() => assertHttpTestDatabase("pas-une-url"), /absente|inattendu/)
  assert.throws(() => assertHttpTestDatabase("mysql://["), /illisible/)
})

test("le serveur d ingenierie et le Compose applicatif sont refuses", () => {
  assert.throws(
    () => assertHttpTestDatabase(url("fyp_engineering_http", "127.0.0.1", "3307", "fyp_http")),
    /Port 3307 refusé/,
  )
  assert.throws(
    () => assertHttpTestDatabase(url("fyp_engineering", "127.0.0.1", "3307")),
    /Port 3307 refusé/,
  )
  assert.throws(
    () => assertHttpTestDatabase(url("fyp_engineering_http", "mysql", "3306", "fyp_http")),
    /Cible Compose refusée/,
  )
  assert.throws(
    () => assertHttpTestDatabase(url("fyp_engineering", "mysql", "3306")),
    /Cible Compose refusée/,
  )
})

test("seule la cible dediee du port 3308 est acceptee", () => {
  const local = assertHttpTestDatabase(url("fyp_engineering_http", "127.0.0.1", "3308", "fyp_http"))
  assert.equal(local.host, "127.0.0.1")
  assert.equal(local.port, "3308")
  assert.equal(local.database, "fyp_engineering_http")
  assert.equal(local.user, "fyp_http")
  assert.equal("password" in local, false)
  assert.equal(local instanceof Promise, false)
  assert.throws(() => assertHttpTestDatabase(url("fyp_engineering_http", "127.0.0.1", "3308")))
  assert.throws(() => assertHttpTestDatabase(url("fyp_engineering", "127.0.0.1", "3308", "fyp_http")))
})

test("le garde des imports n accepte pas le serveur HTTP", () => {
  const engineering = parseDatabaseTarget("mysql://fyp_engineering:unused@127.0.0.1:3307/fyp_engineering")
  assert.equal(engineering.port, "3307")
  assert.equal(engineering.user, "fyp_engineering")
  assert.throws(
    () => parseDatabaseTarget("mysql://fyp_http:unused@127.0.0.1:3308/fyp_engineering_http"),
    /Cible refusée/,
  )
})

test("un hote distant, un autre utilisateur ou un autre protocole est refuse", () => {
  assert.throws(() => assertHttpTestDatabase(url("fyp_engineering_http", "db.example.com", "3306")))
  assert.throws(() => assertHttpTestDatabase(url("fyp_engineering_http", "203.0.113.10", "3306")))
  assert.throws(() => assertHttpTestDatabase(url("fyp_engineering_http", "127.0.0.1", "3308", "autre")))
  assert.throws(() => assertHttpTestDatabase(url("fyp_engineering_http", "127.0.0.1", "3308", "fyp_http", "postgres")))
})

test("le garde-fou et le runner ne contiennent aucun client de base", () => {
  const files = [
    "http-security/database-guard.ts",
    "http-security/preflight.ts",
    "scripts/run-http-security-tests.mjs",
    "lib/catalog-import/local-database.ts",
    "http-security/mysql-compose.yml",
    "docker-compose.yml",
  ]
  for (const file of files) {
    const source = readFileSync(path.join(root, file), "utf8")
    assert.equal(source.includes("prisma"), false, file)
    assert.equal(source.includes("mysql2"), false, file)
    assert.equal(source.includes("createConnection"), false, file)
    assert.equal(source.includes("dotenv"), false, file)
  }
})

test("le compose HTTP est independant du volume d ingenierie", () => {
  const http = readFileSync(path.join(root, "http-security", "mysql-compose.yml"), "utf8")
  const application = readFileSync(path.join(root, "docker-compose.yml"), "utf8")
  assert.equal(http.includes("name: fyp-http-test"), true)
  assert.equal(http.includes("127.0.0.1:3308:3306"), true)
  assert.equal(http.includes("container_name: fyp-http-mysql"), true)
  assert.equal(http.includes("MYSQL_USER: fyp_http"), true)
  assert.equal(http.includes("MYSQL_DATABASE: fyp_engineering_http"), true)
  assert.equal(http.includes("tmpfs:"), true)
  assert.equal(http.includes("engineering_mysql_data"), false)
  assert.equal(http.includes("3307"), false)
  assert.equal(http.includes(".env.docker"), false)
  assert.equal(/^volumes:/m.test(http), false)
  assert.equal(application.includes("engineering_mysql_data"), true)
  assert.equal(application.includes("127.0.0.1:3307:3306"), true)
  assert.equal(application.includes("name: tradingcampany-engineering"), true)
})

test("une configuration invalide arrete le runner avant les tests", () => {
  const cases = [
    undefined,
    url("fyp_engineering", "127.0.0.1", "3307"),
    url("fyp_engineering_http", "127.0.0.1", "3307", "fyp_http"),
    url("fyp_engineering_http", "mysql", "3306", "fyp_http"),
    url("fyp_engineering_http", "db.example.com", "3306"),
  ]
  for (const databaseUrl of cases) {
    const result = runRunner(databaseUrl)
    const output = `${result.stdout || ""}\n${result.stderr || ""}`
    assert.notEqual(result.status, 0)
    assert.equal(output.includes("ℹ tests"), false)
    assert.equal(output.includes(password), false)
    assert.equal(output.includes("Prisma"), false)
    assert.equal(output.includes("ECONNREFUSED"), false)
  }
})
