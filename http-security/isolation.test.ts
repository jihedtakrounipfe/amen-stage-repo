import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import {
  assertDisposableTarget,
  assertExternalServicesAbsent,
  createDisposableSchema,
  destroyDisposableDatabase,
  DISPOSABLE_LIFECYCLE,
  LIVE_MYSQL_ENABLED,
  openDisposableConnection,
  resetDisposableFixtures,
  seedDisposableFixtures,
} from "./connection-gate"
import { externalCalls, installFetchFence, resetExternalCalls } from "./external-fence"
import { fixtureDocuments, fixtureShares, fixtureUsers, HTTP_SCENARIOS } from "./fixtures"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const httpDatabase = "mysql://fyp_http:unused@127.0.0.1:3308/fyp_engineering_http"

test("une cible ambigue est refusee avant toute connexion", () => {
  assert.equal(LIVE_MYSQL_ENABLED, false)
  assert.throws(() => assertDisposableTarget(undefined), /absente|inattendu/)
  assert.throws(
    () => assertDisposableTarget("mysql://fyp_engineering:unused@127.0.0.1:3307/fyp_engineering"),
    /Port 3307 refusé/,
  )
  assert.throws(
    () => assertDisposableTarget("mysql://fyp_http:unused@mysql:3306/fyp_engineering_http"),
    /Cible Compose refusée/,
  )
  assert.throws(
    () => assertDisposableTarget("mysql://fyp_engineering:unused@db.example.com:3306/fyp_engineering_http"),
    /Hôte refusé|Cible refusée/,
  )
  const accepted = assertDisposableTarget(httpDatabase)
  assert.equal(accepted.database, "fyp_engineering_http")
  assert.equal(accepted.host, "127.0.0.1")
  assert.equal(accepted.port, "3308")
  assert.equal(accepted.user, "fyp_http")
})

test("le cycle de vie s arrete avant MySQL meme avec une cible valide", () => {
  assert.deepEqual(DISPOSABLE_LIFECYCLE[0], "verifier la cible")
  assert.equal(DISPOSABLE_LIFECYCLE.at(-1), "detruire la base")
  for (const action of [openDisposableConnection, createDisposableSchema, seedDisposableFixtures, resetDisposableFixtures, destroyDisposableDatabase]) {
    assert.throws(() => action(httpDatabase), /Connexion MySQL interdite avant validation/)
    assert.throws(
      () => action("mysql://fyp_http:unused@127.0.0.1:3307/fyp_engineering_http"),
      /Port 3307 refusé/,
    )
    assert.throws(
      () => action("mysql://fyp_http:unused@mysql:3306/fyp_engineering_http"),
      /Cible Compose refusée/,
    )
  }
})

test("les services externes doivent etre absents de l environnement de test", () => {
  assert.doesNotThrow(() => assertExternalServicesAbsent({}))
  assert.throws(
    () => assertExternalServicesAbsent({ ANTHROPIC_API_KEY: "cle-de-test", GEMINI_API_KEY: " " }),
    /ANTHROPIC_API_KEY/,
  )
})

test("la barriere reseau bloque fetch et se retire ensuite", async () => {
  resetExternalCalls()
  const restore = installFetchFence()
  try {
    await assert.rejects(fetch("http://127.0.0.1:9/fixture-document"), /Appel reseau externe interdit/) // nosemgrep: typescript.react.security.react-insecure-request.react-insecure-request -- adresse locale rejetee par la barriere, jamais envoyee.
    assert.deepEqual(externalCalls(), [{ kind: "fetch", url: "http://127.0.0.1:9/fixture-document" }])
  } finally {
    restore()
    resetExternalCalls()
  }
  assert.equal(typeof globalThis.fetch, "function")
})

test("les fixtures decrivent les scenarios sans executer de handler", () => {
  assert.equal(fixtureDocuments.privateOwned.userId, fixtureUsers.owner.id)
  assert.equal(fixtureDocuments.privateOwned.folderId, null)
  assert.equal(fixtureShares.quota.downloadLimit, 1)
  assert.equal(fixtureShares.password.passwordPlain, "mot-de-passe-partage")
  assert.equal(HTTP_SCENARIOS.length, 11)
  assert.equal(HTTP_SCENARIOS.every((scenario) => scenario.handler.startsWith("app/api/")), true)
  const implemented = [
    "http-security/connection-gate.ts",
    "http-security/fixtures.ts",
    "http-security/external-fence.ts",
    "http-security/isolation-hook.mjs",
    "http-security/isolation-register.mjs",
    "http-security/probe-isolation.mjs",
  ]
  for (const file of implemented) {
    const source = readFileSync(path.join(root, file), "utf8")
    assert.equal(source.includes("PrismaClient"), false, file)
    assert.equal(source.includes("mysql2"), false, file)
    assert.equal(source.includes("from \"../app/api"), false, file)
    assert.equal(source.includes("from \"@/app/api"), false, file)
  }
})

test("le chargeur stable remplace auth, Blob, Anthropic et Gemini", () => {
  const env = { ...process.env, HTTP_TEST_ISOLATE: "1" }
  for (const key of ["DATABASE_URL", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "BLOB_READ_WRITE_TOKEN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]) {
    delete env[key]
  }
  const isolated = spawnSync(
    process.execPath,
    ["--import", pathToFileURL(path.join(root, "http-security", "isolation-register.mjs")).href, "./http-security/probe-isolation.mjs"],
    { cwd: root, encoding: "utf8", env },
  )
  const isolatedOutput = `${isolated.stdout || ""}\n${isolated.stderr || ""}`
  assert.equal(isolated.status, 0, isolatedOutput)
  assert.equal(isolatedOutput.includes("ISOLATION_STUBS_OK"), true)
  assert.equal(isolatedOutput.includes("ECONNREFUSED"), false)
  assert.equal(isolatedOutput.includes("Prisma"), false)

  const open = spawnSync(
    process.execPath,
    [path.join(root, "http-security", "probe-isolation.mjs")],
    { cwd: root, encoding: "utf8", env },
  )
  const openOutput = `${open.stdout || ""}\n${open.stderr || ""}`
  assert.notEqual(open.status, 0)
  assert.equal(openOutput.includes("ISOLATION_STUBS_OK"), false)
  assert.equal(openOutput.includes("ECONNREFUSED"), false)
})
