import { spawnSync } from "node:child_process"
import bcrypt from "bcryptjs"
import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { installFixtureFetch, resetExternalCalls } from "./external-fence"
import { FIXTURE_FILE_URL } from "./fixtures"
import { shareUnlockCookieName, shareUnlockToken } from "../lib/share-access"
import { assertHttpWrite } from "./write-gate"

const USERS = {
  owner: "http-user-owner",
  other: "http-user-other",
  admin: "http-user-admin",
}
const ROLE = "http-role-documents"
const PERMISSION = "http-perm-documents-create"
const DOCS = { private: "http-doc-private", company: "http-doc-company" }
const SHARES = {
  open: "http-share-open",
  expired: "http-share-expired",
  password: "http-share-password",
  quota: "http-share-quota",
}
const TOKENS = {
  open: "http-token-open",
  expired: "http-token-expired",
  password: "http-token-password",
  quota: "http-token-quota",
}
const SHARE_PASSWORD = "mot-de-passe-partage"
const FILE_BODY = "contenu-fixture"

type Scenario = { id: string; ok: boolean; status?: number; note?: string }
type RouteContext = { params: Promise<Record<string, string>> }
type Handler = (request: NextRequest, context: RouteContext) => Promise<Response>

const globals = globalThis as typeof globalThis & {
  __httpTestSession?: { user: { id: string; role: string; name: string; email: string } } | null
  __httpIsolationCalls?: string[]
}

function scrub(value: string, secret: string): string {
  return value.split(secret).join("[masque]").replace(/mysql:\/\/[^\s@]+@/g, "mysql://[masque]@").slice(0, 240)
}

function assertContainer(): void {
  const inspected = spawnSync(
    "docker",
    ["inspect", "fyp-http-mysql", "--format", "{{if .State.Health}}{{.State.Health.Status}}{{else}}absent{{end}}|{{json .Mounts}}|{{json .HostConfig.Binds}}|{{json .HostConfig.Tmpfs}}"],
    { encoding: "utf8" },
  )
  if (inspected.status !== 0) throw new Error("Conteneur fyp-http-mysql illisible.")
  const [health, mounts, binds, tmpfs] = inspected.stdout.trim().split("|")
  if (health !== "healthy") throw new Error("Conteneur non healthy.")
  if (mounts !== "[]" || binds !== "null" || !tmpfs?.includes('"/var/lib/mysql"')) {
    throw new Error("Isolation du conteneur non conforme.")
  }
  const port = spawnSync("docker", ["port", "fyp-http-mysql"], { encoding: "utf8" })
  const lines = port.stdout.trim().split(/\r?\n/).filter(Boolean)
  if (lines.length !== 1 || lines[0] !== "3306/tcp -> 127.0.0.1:3308") throw new Error("Port inattendu.")
}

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

function session(id: string | null, role = "CLIENT") {
  globals.__httpTestSession = id
    ? { user: { id, role, name: "Session HTTP", email: `${id}@example.test` } }
    : null
}

function leaks(value: string, secret: string): boolean {
  const lower = value.toLowerCase()
  return (
    value.includes(secret) ||
    value.includes(FIXTURE_FILE_URL) ||
    lower.includes("mysql://") ||
    lower.includes("prisma") ||
    lower.includes("node_modules") ||
    lower.includes("select ") ||
    lower.includes("syntax error")
  )
}

async function bodyOf(response: Response) {
  const text = await response.text()
  let json: unknown = null
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  const headers = [...response.headers.entries()].map(([key, value]) => `${key}:${value}`).join("\n")
  return { status: response.status, text, json, headers, location: response.headers.get("location"), type: response.headers.get("content-type") }
}

function stage(name: string) {
  process.stderr.write(`stage ${name}\n`)
}

async function main() {
  stage("conteneur")
  assertContainer()
  stage("identifiant")
  const password = containerPassword()
  const databaseUrl = `mysql://fyp_http:${encodeURIComponent(password)}@127.0.0.1:3308/fyp_engineering_http`
  process.env.DATABASE_URL = databaseUrl
  process.env.AUTH_SECRET = "secret-de-test-http-24"
  process.env.CRON_SECRET = "cron-secret-de-test-24ch"
  process.env.OPS_INSIGHTS_TOKEN = "insights-token-de-test-24"
  process.env.OPS_AGENTS_TOKEN = "agents-token-de-test-24xx"
  process.env.BLOB_TRADING_READ_WRITE_TOKEN = "jeton-blob-de-test-local"
  // Fail-closed PRIVATE (Agent 1) : le probe upload PRIVATE exige un store privé configuré.
  process.env.BLOB_PRIVATE_READ_WRITE_TOKEN = "jeton-blob-prive-de-test-local"
  ;(process.env as { NODE_ENV?: string }).NODE_ENV = "test"
  for (const key of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "BLOB_READ_WRITE_TOKEN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]) {
    delete process.env[key]
  }
  const blocked = assertHttpWrite.length
  void blocked
  let refused = ""
  try {
    assertHttpWrite("mysql://fyp_http:unused@127.0.0.1:3307/fyp_engineering_http")
  } catch (error) {
    refused = error instanceof Error ? error.message : ""
  }
  const target = assertHttpWrite(databaseUrl)
  if (target.user !== "fyp_http" || target.port !== "3308" || target.database !== "fyp_engineering_http") {
    throw new Error("Cible inattendue.")
  }

  const client = prisma
  const scenarios: Scenario[] = []
  const extraDocuments: string[] = []
  let createdReports: string[] = []
  let createdPermissions: string[] = []
  const push = (id: string, ok: boolean, status?: number, note?: string) => {
    scenarios.push({ id, ok, status, note: note ? scrub(note, password) : undefined })
  }

  const cleanup = async () => {
    const uploaded = await client.document.findMany({
      where: { userId: { in: Object.values(USERS) }, name: { startsWith: "http-upload-" } },
      select: { id: true },
    })
    const documentIds = [...new Set([...Object.values(DOCS), ...extraDocuments, ...uploaded.map((row) => row.id)])]
    await client.documentShare.deleteMany({ where: { OR: [{ id: { in: Object.values(SHARES) } }, { documentId: { in: documentIds } }] } })
    await client.document.deleteMany({ where: { id: { in: documentIds } } })
    if (createdReports.length > 0) await client.opsAiReport.deleteMany({ where: { id: { in: createdReports } } })
    if (createdPermissions.length > 0) {
      await client.rolePermission.deleteMany({ where: { permissionId: { in: createdPermissions } } })
      await client.permission.deleteMany({ where: { id: { in: createdPermissions } } })
    }
    const strayPermissions = (await client.permission.findMany({ where: { key: { startsWith: "amen:ops:" } }, select: { id: true } })).map((row) => row.id)
    if (strayPermissions.length > 0) {
      await client.rolePermission.deleteMany({ where: { permissionId: { in: strayPermissions } } })
      await client.permission.deleteMany({ where: { id: { in: strayPermissions } } })
    }
    const strayReports = (await client.opsAiReport.findMany({ where: { kind: "VEILLE", createdByUserId: "system" }, select: { id: true } })).map((row) => row.id)
    if (strayReports.length > 0) await client.opsAiReport.deleteMany({ where: { id: { in: strayReports } } })
    await client.userRoleLink.deleteMany({ where: { userId: { in: Object.values(USERS) }, roleId: ROLE } })
    await client.rolePermission.deleteMany({ where: { roleId: ROLE, permissionId: PERMISSION } })
    await client.permission.deleteMany({ where: { id: PERMISSION } })
    await client.role.deleteMany({ where: { id: ROLE } })
    await client.user.deleteMany({ where: { id: { in: Object.values(USERS) } } })
  }

  try {
    stage("lecture")
    const rows = await client.$queryRawUnsafe<Array<{ db: string; user: string }>>("SELECT DATABASE() AS db, CURRENT_USER() AS user")
    if (rows[0]?.db !== "fyp_engineering_http" || rows[0]?.user !== "fyp_http@%") throw new Error("Lecture SQL inattendue.")
    await cleanup()
    const passwordHash = await bcrypt.hash(SHARE_PASSWORD, 4)
    await client.user.createMany({
      data: [
        { id: USERS.owner, email: "owner.http@example.test", name: "Proprietaire HTTP", role: "CLIENT" },
        { id: USERS.other, email: "other.http@example.test", name: "Autre HTTP", role: "CLIENT" },
        { id: USERS.admin, email: "admin.http@example.test", name: "Admin HTTP", role: "ADMIN" },
      ],
    })
    await client.permission.create({
      data: { id: PERMISSION, key: "amen:documents:create", label: "Creation HTTP", businessUnit: "AMEN", module: "DOCUMENTS", action: "CREATE" },
    })
    await client.role.create({ data: { id: ROLE, key: "http-documents", name: "Documents HTTP", businessUnit: "AMEN" } })
    await client.rolePermission.create({ data: { roleId: ROLE, permissionId: PERMISSION } })
    await client.userRoleLink.createMany({ data: [USERS.owner, USERS.admin].map((userId) => ({ userId, roleId: ROLE })) })
    await client.document.createMany({
      data: [
        { id: DOCS.private, businessUnit: "AMEN", type: "OTHER", name: "prive.txt", url: FIXTURE_FILE_URL, mimeType: "text/plain", visibility: "PRIVATE", userId: USERS.owner },
        { id: DOCS.company, businessUnit: "AMEN", type: "OTHER", name: "societe.txt", url: FIXTURE_FILE_URL, mimeType: "text/plain", visibility: "COMPANY", userId: USERS.owner },
      ],
    })
    stage("fixtures")
    await client.documentShare.createMany({
      data: [
        { id: SHARES.open, documentId: DOCS.private, publicToken: TOKENS.open, isPublic: true, createdById: USERS.owner, permission: "VIEW" },
        { id: SHARES.expired, documentId: DOCS.private, publicToken: TOKENS.expired, isPublic: true, expiresAt: new Date("2000-01-01T00:00:00.000Z"), createdById: USERS.owner, permission: "VIEW" },
        { id: SHARES.password, documentId: DOCS.private, publicToken: TOKENS.password, isPublic: true, password: passwordHash, createdById: USERS.owner, permission: "VIEW" },
        { id: SHARES.quota, documentId: DOCS.private, publicToken: TOKENS.quota, isPublic: true, downloadLimit: 1, downloadCount: 0, createdById: USERS.owner, permission: "VIEW" },
      ],
    })

    const knownPermissions = new Set((await client.permission.findMany({ select: { id: true } })).map((row) => row.id))
    const knownReports = new Set((await client.opsAiReport.findMany({ select: { id: true } })).map((row) => row.id))
    globals.__httpIsolationCalls = []
    resetExternalCalls()
    installFixtureFetch(FIXTURE_FILE_URL)

    stage("import")
    const download = (await import("../app/api/documents/[id]/download/route")).GET as Handler
    const share = await import("../app/api/share/[token]/route")
    const shareDownload = await import("../app/api/share/[token]/download/route")
    const { uploadDocument } = await import("../app/actions/document")
    stage("import-cron")
    const cron = (await import("../app/api/ops/cron/watch/route")).GET as (request: NextRequest) => Promise<Response>
    const insights = (await import("../app/api/ops/insights/route")).GET as (request: NextRequest) => Promise<Response>
    const agents = await import("../app/api/ops/agents/customer-insights/route")

    if (process.argv[2] === "--insights-admin") {
      session(USERS.admin, "ADMIN")
      const insightsAdmin = await bodyOf(await insights(new NextRequest("http://127.0.0.1:3000/api/ops/insights")))
      createdPermissions = (await client.permission.findMany({ select: { id: true } })).map((row) => row.id).filter((id) => !knownPermissions.has(id))
      const ok = insightsAdmin.status === 200 && !leaks(insightsAdmin.text, password)
      console.log(`ADMIN ${JSON.stringify({ id: "insights-admin", ok, status: insightsAdmin.status, note: ok ? undefined : scrub(insightsAdmin.text, password) })}`)
      return
    }

    const call = async (handler: Handler, url: string, id: string, init?: RequestInit) => {
      const response = await handler(new NextRequest(url, init), { params: Promise.resolve({ id, token: id }) })
      return bodyOf(response)
    }

    session(null)
    const anonymous = await call(download, "http://127.0.0.1:3000/api/documents/x", DOCS.private)
    push("document-anonyme", anonymous.status === 401 && !leaks(anonymous.text, password), anonymous.status)

    session(USERS.owner)
    const missing = await call(download, "http://127.0.0.1:3000/api/documents/absent", "http-doc-absent")
    push("document-inexistant", missing.status === 404 && !leaks(missing.text, password), missing.status)

    session(USERS.other)
    const otherPrivate = await call(download, "http://127.0.0.1:3000/api/documents/prive", DOCS.private)
    push("document-prive-autre", otherPrivate.status === 404 && !leaks(otherPrivate.text + otherPrivate.headers, password), otherPrivate.status)

    session(USERS.admin, "ADMIN")
    const adminPrivate = await call(download, "http://127.0.0.1:3000/api/documents/prive", DOCS.private)
    push("document-prive-admin", adminPrivate.status === 404 && !leaks(adminPrivate.text + adminPrivate.headers, password), adminPrivate.status)

    session(USERS.owner)
    const owned = await call(download, "http://127.0.0.1:3000/api/documents/prive", DOCS.private)
    push(
      "document-prive-proprietaire",
      owned.status === 200 && owned.text === FILE_BODY && !owned.headers.includes(FIXTURE_FILE_URL) && !leaks(owned.headers, password),
      owned.status,
    )

    session(USERS.other)
    const company = await call(download, "http://127.0.0.1:3000/api/documents/societe", DOCS.company)
    push(
      "document-company-client",
      (company.status === 307 || company.status === 302) && company.location === FIXTURE_FILE_URL,
      company.status,
      "COMPANY sans dossier redirige vers l'URL enregistree.",
    )

    const beforeUploads = await client.document.count({ where: { userId: USERS.owner } })
    session(null)
    const uploadAnonymous = await uploadDocument(form("http-upload-anon.png", png(), "image/png"))
    session(USERS.other)
    const uploadForbidden = await uploadDocument(form("http-upload-interdit.png", png(), "image/png"))
    session(USERS.owner)
    const uploadMissing = await uploadDocument(new FormData())
    const uploadSvg = await uploadDocument(form("http-upload-mauvais.svg", "<svg></svg>", "image/svg+xml"))
    const uploadHuge = await uploadDocument(form("http-upload-gros.png", new Uint8Array(10 * 1024 * 1024 + 1), "image/png"))
    const uploadMismatch = await uploadDocument(form("http-upload-faux.png", "pas-une-image", "image/png"))
    const uploadScript = await uploadDocument(form("http-upload-<script>alert(1)</script>.png", png(), "image/png"))
    const afterDenied = await client.document.count({ where: { userId: USERS.owner } })
    const scriptDocument = uploadScript.success ? uploadScript.document : undefined
    if (scriptDocument && "id" in scriptDocument && typeof scriptDocument.id === "string") extraDocuments.push(scriptDocument.id)
    push("upload-anonyme", "error" in uploadAnonymous && uploadAnonymous.error === "Non authentifié", undefined, uploadAnonymous.error)
    push("upload-sans-permission", "error" in uploadForbidden && uploadForbidden.error === "Non autorisé", undefined, uploadForbidden.error)
    push("upload-champs-manquants", "error" in uploadMissing && uploadMissing.error === "Données manquantes", undefined, uploadMissing.error)
    push("upload-svg", "error" in uploadSvg && uploadSvg.error === "Les fichiers SVG ne sont pas acceptés.", undefined, uploadSvg.error)
    push("upload-trop-volumineux", "error" in uploadHuge && Boolean(uploadHuge.error?.includes("trop volumineux")), undefined, uploadHuge.error)
    push("upload-mime-different", "error" in uploadMismatch && uploadMismatch.error === "Le contenu du fichier ne correspond pas au type annoncé.", undefined, uploadMismatch.error)
    push(
      "upload-autorise-sans-url",
      Boolean(uploadScript.success) && scriptDocument !== undefined && !("url" in scriptDocument) && !JSON.stringify(uploadScript).includes(FIXTURE_FILE_URL),
    )
    push("upload-refus-sans-ligne", afterDenied === beforeUploads + (uploadScript.success ? 1 : 0))

    const shareGet = share.GET as Handler
    const sharePost = share.POST as Handler
    const shareGetDownload = shareDownload.GET as Handler
    const sharePostDownload = shareDownload.POST as Handler
    const unknown = await call(shareGet, "http://127.0.0.1:3000/api/share/inconnu", "http-token-inconnu")
    const injected = await call(shareGet, "http://127.0.0.1:3000/api/share/injecte", "' OR 1=1 --")
    const scriptToken = await call(shareGet, "http://127.0.0.1:3000/api/share/script", "<script>alert(1)</script>")
    const expired = await call(shareGet, "http://127.0.0.1:3000/api/share/expire", TOKENS.expired)
    push("partage-inconnu", unknown.status === 404 && !leaks(unknown.text, password), unknown.status)
    push("partage-sql", (injected.status === 404 || injected.status === 403 || injected.status === 500) && !leaks(injected.text, password), injected.status)
    push("partage-script", (scriptToken.status === 404 || scriptToken.status === 403) && !leaks(scriptToken.text, password) && scriptToken.type?.includes("json"), scriptToken.status)
    push("partage-expire", expired.status === 403 && !leaks(expired.text, password), expired.status)

    const wrongPassword = await call(sharePost, "http://127.0.0.1:3000/api/share/mot", TOKENS.password, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "mauvais-mot" }),
    })
    const malformed = await call(sharePost, "http://127.0.0.1:3000/api/share/mot", TOKENS.password, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "<<<",
    })
    const rightPassword = await call(sharePost, "http://127.0.0.1:3000/api/share/mot", TOKENS.password, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: SHARE_PASSWORD }),
    })
    const locked = await call(shareGet, "http://127.0.0.1:3000/api/share/mot", TOKENS.password)
    const unlock = await shareUnlockToken(TOKENS.password, process.env.AUTH_SECRET ?? "", {
      binding: passwordHash,
    })
    const unlocked = await call(shareGet, "http://127.0.0.1:3000/api/share/mot", TOKENS.password, {
      headers: { cookie: `${shareUnlockCookieName(TOKENS.password)}=${unlock}` },
    })
    push("partage-mot-incorrect", wrongPassword.status === 403 && !leaks(wrongPassword.text, password), wrongPassword.status)
    push("partage-json-invalide", malformed.status === 403 && !leaks(malformed.text, password), malformed.status)
    push("partage-mot-correct", rightPassword.status === 200 && Boolean(rightPassword.headers.includes("set-cookie")), rightPassword.status)
    push("partage-sans-cookie", locked.status === 403, locked.status)
    push("partage-avec-cookie", unlocked.status === 200 && !leaks(unlocked.text, password), unlocked.status)

    const preview = await call(shareGetDownload, "http://127.0.0.1:3000/api/share/quota", TOKENS.quota)
    const countAfterPreview = await client.documentShare.findUnique({ where: { id: SHARES.quota }, select: { downloadCount: true } })
    const firstDownload = await call(sharePostDownload, "http://127.0.0.1:3000/api/share/quota", TOKENS.quota, { method: "POST" })
    const countAfterFirst = await client.documentShare.findUnique({ where: { id: SHARES.quota }, select: { downloadCount: true } })
    const secondDownload = await call(sharePostDownload, "http://127.0.0.1:3000/api/share/quota", TOKENS.quota, { method: "POST" })
    const countAfterSecond = await client.documentShare.findUnique({ where: { id: SHARES.quota }, select: { downloadCount: true } })
    await client.documentShare.update({ where: { id: SHARES.quota }, data: { downloadCount: 0 } })
    const concurrent = await Promise.all([
      call(sharePostDownload, "http://127.0.0.1:3000/api/share/quota", TOKENS.quota, { method: "POST" }),
      call(sharePostDownload, "http://127.0.0.1:3000/api/share/quota", TOKENS.quota, { method: "POST" }),
    ])
    const countAfterConcurrent = await client.documentShare.findUnique({ where: { id: SHARES.quota }, select: { downloadCount: true } })
    const acceptedConcurrent = concurrent.filter((item) => item.status === 200).length
    push("quota-apercu-sans-consommation", preview.status === 200 && preview.text === FILE_BODY && countAfterPreview?.downloadCount === 0, preview.status)
    push("quota-telechargement", firstDownload.status === 200 && countAfterFirst?.downloadCount === 1, firstDownload.status)
    push("quota-depasse", secondDownload.status === 403 && countAfterSecond?.downloadCount === 1, secondDownload.status)
    push("quota-concurrent", acceptedConcurrent === 1 && countAfterConcurrent?.downloadCount === 1, acceptedConcurrent)

    stage("cron-absent")
    session(null)
    const cronMissing = await bodyOf(await cron(new NextRequest("http://127.0.0.1:3000/api/ops/cron/watch")))
    stage("cron-incorrect")
    const cronWrong = await bodyOf(await cron(new NextRequest("http://127.0.0.1:3000/api/ops/cron/watch", { headers: { authorization: "Bearer secret-incorrect-de-test-24" } })))
    stage("cron-valide")
    const cronValid = await bodyOf(await Promise.race([
      cron(new NextRequest("http://127.0.0.1:3000/api/ops/cron/watch", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })),
      new Promise<Response>((_, reject) => setTimeout(() => reject(new Error("delai veille")), 20000)),
    ]))
    createdReports = (await client.opsAiReport.findMany({ select: { id: true } })).map((row) => row.id).filter((id) => !knownReports.has(id))
    const calls = globals.__httpIsolationCalls ?? []
    push("cron-secret-absent", cronMissing.status === 401 && !leaks(cronMissing.text, password), cronMissing.status)
    push("cron-secret-incorrect", cronWrong.status === 401 && !leaks(cronWrong.text, password), cronWrong.status)
    push(
      "cron-secret-valide-sans-ia",
      (cronValid.status === 200 || cronValid.status === 500) && !leaks(cronValid.text, password) && !calls.includes("anthropic") && !calls.includes("gemini"),
      cronValid.status,
    )

    const insightsMissing = await bodyOf(await insights(new NextRequest("http://127.0.0.1:3000/api/ops/insights")))
    const insightsWrong = await bodyOf(await insights(new NextRequest("http://127.0.0.1:3000/api/ops/insights", { headers: { authorization: "Bearer bearer-invalide-de-test-24" } })))
    const insightsToken = await bodyOf(await insights(new NextRequest("http://127.0.0.1:3000/api/ops/insights", { headers: { authorization: `Bearer ${process.env.OPS_INSIGHTS_TOKEN}` } })))
    const insightsScript = await bodyOf(await insights(new NextRequest("http://127.0.0.1:3000/api/ops/insights?period=%3Cscript%3Ealert(1)%3C/script%3E", { headers: { authorization: `Bearer ${process.env.OPS_INSIGHTS_TOKEN}` } })))
    session(USERS.other)
    const insightsClient = await bodyOf(await insights(new NextRequest("http://127.0.0.1:3000/api/ops/insights")))
    createdPermissions = (await client.permission.findMany({ select: { id: true } })).map((row) => row.id).filter((id) => !knownPermissions.has(id))
    if (process.argv[2] !== "--insights-admin") {
      const child = spawnSync(process.execPath, [...process.execArgv, process.argv[1], "--insights-admin"], {
        cwd: process.cwd(),
        env: process.env,
        encoding: "utf8",
      })
      const adminLine = child.stdout.split(/\r?\n/).find((item) => item.startsWith("ADMIN "))
      const admin = adminLine ? JSON.parse(adminLine.slice("ADMIN ".length)) as Scenario : { id: "insights-admin", ok: false, note: scrub(child.stderr || "sous-processus vide", password) }
      scenarios.push(admin)
    }
    push("insights-sans-session", insightsMissing.status === 401, insightsMissing.status)
    push("insights-bearer-invalide-sans-session", insightsWrong.status === 401 && !leaks(insightsWrong.text, password), insightsWrong.status)
    push("insights-bearer-valide", insightsToken.status === 200 && !leaks(insightsToken.text, password), insightsToken.status, insightsToken.status === 200 ? undefined : insightsToken.text)
    push("insights-periode-malveillante", insightsScript.status === 200 && !leaks(insightsScript.text, password), insightsScript.status)
    push("insights-client-sans-droit", insightsClient.status === 403 && !leaks(insightsClient.text, password), insightsClient.status)

    const agentsGet = agents.GET as (request: NextRequest) => Promise<Response>
    const agentsPost = agents.POST as (request: NextRequest) => Promise<Response>
    const agentsMissing = await bodyOf(await agentsGet(new NextRequest("http://127.0.0.1:3000/api/ops/agents/customer-insights")))
    const agentsWrong = await bodyOf(await agentsGet(new NextRequest("http://127.0.0.1:3000/api/ops/agents/customer-insights", { headers: { authorization: "Bearer bearer-invalide-de-test-24" } })))
    const agentsValid = await bodyOf(await agentsGet(new NextRequest("http://127.0.0.1:3000/api/ops/agents/customer-insights", { headers: { authorization: `Bearer ${process.env.OPS_AGENTS_TOKEN}` } })))
    const agentsMalformed = await bodyOf(await agentsPost(new NextRequest("http://127.0.0.1:3000/api/ops/agents/customer-insights", { method: "POST", headers: { authorization: `Bearer ${process.env.OPS_AGENTS_TOKEN}`, "content-type": "application/json" }, body: "<<<" })))
    const agentsEmpty = await bodyOf(await agentsPost(new NextRequest("http://127.0.0.1:3000/api/ops/agents/customer-insights", { method: "POST", headers: { authorization: `Bearer ${process.env.OPS_AGENTS_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ insights: [] }) })))
    const agentsUnknown = await bodyOf(await agentsPost(new NextRequest("http://127.0.0.1:3000/api/ops/agents/customer-insights", { method: "POST", headers: { authorization: `Bearer ${process.env.OPS_AGENTS_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ insights: [{ customerId: "http-client-inconnu", summary: "<script>alert(1)</script>" }] }) })))
    const insightRows = await client.opsCustomerInsight.count()
    push("agents-bearer-absent", agentsMissing.status === 401, agentsMissing.status)
    push("agents-bearer-invalide", agentsWrong.status === 401, agentsWrong.status)
    push("agents-bearer-valide", agentsValid.status === 200 && !leaks(agentsValid.text, password) && !calls.includes("anthropic"), agentsValid.status)
    push("agents-json-invalide", agentsMalformed.status === 400 && !leaks(agentsMalformed.text, password), agentsMalformed.status)
    push("agents-insights-vides", agentsEmpty.status === 400, agentsEmpty.status)
    push("agents-client-inconnu", agentsUnknown.status === 200 && insightRows === 0 && !leaks(agentsUnknown.text, password), agentsUnknown.status)

    push("garde-port-ingenierie", refused.includes("Port ") && refused.includes("refusé"))
  } catch (error) {
    const message = error instanceof Error ? error.stack ?? error.message : String(error)
    push("execution", false, undefined, scrub(message, password))
  } finally {
    await cleanup()
    const residual = {
      users: await client.user.count({ where: { id: { in: Object.values(USERS) } } }),
      documents: await client.document.count({ where: { OR: [{ id: { in: Object.values(DOCS) } }, { name: { startsWith: "http-upload-" } }] } }),
      shares: await client.documentShare.count({ where: { id: { in: Object.values(SHARES) } } }),
      reports: createdReports.length === 0 ? 0 : await client.opsAiReport.count({ where: { id: { in: createdReports } } }),
      permissions: createdPermissions.length === 0 ? 0 : await client.permission.count({ where: { id: { in: createdPermissions } } }),
      insights: await client.opsCustomerInsight.count(),
    }
    await client.$disconnect()
    const failed = scenarios.filter((item) => !item.ok)
    console.log(JSON.stringify({ scenarios, failed: failed.length, residual, external: globals.__httpIsolationCalls ?? [] }))
    if (failed.length > 0 || Object.values(residual).some((count) => count !== 0)) process.exitCode = 1
    process.exit(process.exitCode ?? 0)
  }
}

function png(): Uint8Array {
  return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
}

function form(name: string, bytes: Uint8Array | string, type: string): FormData {
  const data = new FormData()
  const part: BlobPart = typeof bytes === "string" ? bytes : Uint8Array.from(bytes)
  data.set("file", new File([part], name, { type }))
  data.set("type", "OTHER")
  data.set("name", name)
  return data
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(message.replace(/mysql:\/\/[^\s@]+@/g, "mysql://[masque]@"))
  process.exit(1)
})
