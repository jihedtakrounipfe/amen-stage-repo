import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const devGatePassword = "mot-de-passe-gate-de-test"

type Result = {
  name: string
  status: number | null
  text: string
  headers: Record<string, string>
  thrown: string | null
  calls: string[]
  prisma: string[]
  fetch: string[]
}

function report(): Result[] {
  assert.notEqual(process.env.HTTP_TEST_ISOLATE, "1")
  const env: NodeJS.ProcessEnv = { ...process.env, HTTP_TEST_ISOLATE: "1" }
  for (const key of [
    "DATABASE_URL",
    "ANTHROPIC_API_KEY",
    "GEMINI_API_KEY",
    "BLOB_READ_WRITE_TOKEN",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "TURNSTILE_SECRET_KEY",
    "SMTP_HOST",
    "DEV_GATE_PASSWORD",
    "AUTH_SECRET",
    "NEXTAUTH_SECRET",
  ]) {
    delete env[key]
  }
  env.DATABASE_URL = "mysql://fyp_http:unused@127.0.0.1:3308/fyp_engineering_http"
  env.DEV_GATE_PASSWORD = devGatePassword
  ;(env as { NODE_ENV?: string }).NODE_ENV = "production"

  const child = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--import",
      pathToFileURL(path.join(root, "http-security", "isolation-register.mjs")).href,
      "./http-security/probe-api-authz.ts",
    ],
    { cwd: root, encoding: "utf8", env },
  )
  const output = `${child.stdout || ""}\n${child.stderr || ""}`
  assert.equal(child.status, 0, output.slice(-3000))
  assert.equal(output.includes(devGatePassword), false)
  const line = child.stdout.split(/\r?\n/).find((item) => item.startsWith('{"results"'))
  assert.equal(typeof line, "string", output.slice(-3000))
  return (JSON.parse(line as string) as { results: Result[] }).results
}

const results = report()

function result(name: string): Result {
  const found = results.find((item) => item.name === name)
  assert.ok(found, name)
  return found
}

function noLeak(item: Result) {
  const lower = item.text.toLowerCase()
  for (const marker of ["prisma", "mysql", "next_redirect", "forbidden", "stack", "node_modules", "connexion mysql interdite"]) {
    assert.equal(lower.includes(marker), false, `${item.name} : ${marker}`)
  }
}

function untouched(item: Result) {
  assert.deepEqual(item.prisma, [], `${item.name} : Prisma`)
  assert.deepEqual(item.fetch, [], `${item.name} : réseau`)
  assert.equal(item.thrown, null, `${item.name} : exception`)
}

test("exports Word : anonyme 401, CLIENT 403, avant toute requête", () => {
  for (const label of ["invoice", "proforma", "quote"]) {
    const anonymous = result(`${label}-anonyme`)
    assert.equal(anonymous.status, 401, anonymous.text)
    untouched(anonymous)
    noLeak(anonymous)
    const client = result(`${label}-CLIENT`)
    assert.equal(client.status, 403, client.text)
    untouched(client)
    noLeak(client)
  }
})

test("liste des utilisateurs et dépôt de workflow refusés aux non-équipe", () => {
  for (const name of ["users", "workflow"]) {
    const anonymous = result(`${name}-anonyme`)
    assert.equal(anonymous.status, 401, anonymous.text)
    untouched(anonymous)
    const client = result(`${name}-CLIENT`)
    assert.equal(client.status, 403, client.text)
    untouched(client)
    noLeak(client)
  }
})

test("contact : X-Forwarded-Host localhost ne choisit pas la clé de test en production", () => {
  const item = result("contact-hote-localhost-production")
  assert.equal(item.status, 503, item.text)
  assert.deepEqual(JSON.parse(item.text), { ok: false, error: "CAPTCHA_UNAVAILABLE" })
  untouched(item)
})

test("contact : entrées malformées → 400 sans base ni réseau", () => {
  for (const name of ["contact-json-invalide", "contact-tableau", "contact-email-invalide", "contact-champ-objet"]) {
    const item = result(name)
    assert.equal(item.status, 400, `${name} ${item.text}`)
    untouched(item)
    noLeak(item)
  }
})

test("accès client : jeton absent, illisible ou mal formé refusé avant la base", () => {
  assert.equal(result("client-token-absent").status, 400)
  assert.equal(result("client-token-json-invalide").status, 400)
  assert.equal(result("client-token-forme").status, 401)
  assert.equal(result("client-operation-forme").status, 404)
  for (const name of ["client-token-absent", "client-token-json-invalide", "client-token-forme", "client-operation-forme"]) {
    untouched(result(name))
    noLeak(result(name))
  }
})

test("partage protégé : le 11e essai depuis la même IP est bloqué avant la base", () => {
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const item = result(`partage-essai-${attempt}`)
    assert.notEqual(item.status, 429, `essai ${attempt}`)
    assert.notEqual(item.status, 200, `essai ${attempt}`)
    noLeak(item)
  }
  const blocked = result("partage-essai-11")
  assert.equal(blocked.status, 429, blocked.text)
  untouched(blocked)
  noLeak(blocked)
})

test("dev-gate : 10 mauvais mots de passe puis 429", () => {
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const item = result(`dev-gate-essai-${attempt}`)
    assert.equal(item.status, 401, `essai ${attempt} ${item.text}`)
    assert.equal(item.headers["set-cookie"], undefined)
  }
  const blocked = result("dev-gate-essai-11")
  assert.equal(blocked.status, 429, blocked.text)
  assert.equal(blocked.headers["set-cookie"], undefined)
  untouched(blocked)
})
