import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const cronSecret = "cron-secret-de-test-24ch"
const insightsToken = "insights-token-de-test-24"
const agentsToken = "agents-token-de-test-24xx"

function report() {
  assert.notEqual(process.env.HTTP_TEST_ISOLATE, "1")
  const env: NodeJS.ProcessEnv = { ...process.env, HTTP_TEST_ISOLATE: "1" }
  for (const key of [
    "DATABASE_URL",
    "ANTHROPIC_API_KEY",
    "GEMINI_API_KEY",
    "BLOB_READ_WRITE_TOKEN",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "CRON_SECRET",
    "OPS_INSIGHTS_TOKEN",
    "OPS_AGENTS_TOKEN",
  ]) {
    delete env[key]
  }
  env.DATABASE_URL = "mysql://fyp_http:unused@127.0.0.1:3308/fyp_engineering_http"
  env.CRON_SECRET = cronSecret
  env.OPS_INSIGHTS_TOKEN = insightsToken
  env.OPS_AGENTS_TOKEN = agentsToken

  const child = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--import",
      pathToFileURL(path.join(root, "http-security", "isolation-register.mjs")).href,
      "./http-security/probe-ops.ts",
    ],
    { cwd: root, encoding: "utf8", env },
  )
  const output = `${child.stdout || ""}\n${child.stderr || ""}`
  assert.equal(child.status, 0, output)
  assert.equal(output.includes("ECONNREFUSED"), false)
  assert.equal(output.includes("PrismaClient"), false)
  assert.equal(output.includes(cronSecret), false)
  const line = child.stdout.split(/\r?\n/).find((item) => item.startsWith('{"stubsRefuseNetwork"'))
  assert.equal(typeof line, "string", output)
  return JSON.parse(line)
}

const payload = report()

test("les stubs et le garde de connexion sont interceptes", () => {
  assert.equal(payload.identity.prisma, true)
  assert.equal(payload.identity.anthropic, true)
  assert.equal(payload.identity.gemini, true)
  assert.equal(payload.identity.blob, true)
  assert.equal(payload.stubsRefuseNetwork, true)
  assert.equal(payload.gateBlocked, true)
  assert.equal(payload.gateMessage.includes("Connexion MySQL interdite avant validation."), true)
  assert.deepEqual(payload.importEffects, { calls: [], prisma: [], fetch: [] })
})

test("le cron refuse un secret absent ou incorrect sans Prisma", () => {
  for (const name of ["cron-absent", "cron-incorrect"]) {
    const result = payload.results.find((item) => item.name === name)
    assert.equal(result.thrown, null)
    assert.equal(result.status, 401)
    assert.deepEqual(result.body, { ok: false, error: "Non autorisé" })
    assert.deepEqual(result.prisma, [])
    assert.deepEqual(result.calls, [])
    assert.deepEqual(result.fetch, [])
  }
})

test("le secret cron correct est bloque par le garde avant une requete", () => {
  const result = payload.results.find((item) => item.name === "cron-correct")
  assert.equal(result.status === 200, false)
  assert.equal(result.prisma.length > 0, true)
  assert.deepEqual(result.fetch, [])
  assert.equal(result.calls.includes("anthropic"), false)
  assert.equal(result.calls.includes("gemini"), false)
  assert.equal(result.calls.includes("blob"), false)
  assert.equal(result.calls.includes("auth"), false)
  if (result.thrown) {
    assert.equal(result.thrown.includes("Connexion MySQL interdite avant validation."), true)
    return
  }
  assert.equal(result.status, 500)
  assert.equal(result.body.ok, false)
  assert.equal(result.body.error, "echec")
  assert.deepEqual(result.body.veille, { erreur: "echec" })
})

test("un Bearer Ops invalide ne tombe pas sur la session", () => {
  const insights = payload.results.find((item) => item.name === "insights-invalid")
  assert.equal(insights.thrown, null)
  assert.equal(insights.status, 401)
  assert.deepEqual(insights.body, { error: "Non autorisé" })
  assert.equal(insights.calls.includes("auth"), false)
  assert.deepEqual(insights.prisma, [])
  assert.deepEqual(insights.fetch, [])

  const agents = payload.results.find((item) => item.name === "agents-invalid")
  assert.equal(agents.thrown, null)
  assert.equal(agents.status, 401)
  assert.deepEqual(agents.body, { error: "Non autorisé" })
  assert.equal(agents.calls.includes("auth"), false)
  assert.deepEqual(agents.prisma, [])
  assert.deepEqual(agents.fetch, [])
})
