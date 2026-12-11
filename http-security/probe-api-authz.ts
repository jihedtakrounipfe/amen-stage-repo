import { NextRequest } from "next/server"
import { LIVE_MYSQL_ENABLED, openDisposableConnection } from "./connection-gate"
import { externalCalls, installFetchFence, resetExternalCalls } from "./external-fence"

/**
 * Handlers API réels, sans base : chaque refus doit arriver avant Prisma et avant le réseau.
 * Les sessions viennent du stub @/lib/auth ; Prisma est le stub qui refuse toute connexion.
 */

type IsolationState = {
  __httpOpenConnection?: (raw: string | undefined) => never
  __httpIsolationCalls?: string[]
  __httpPrismaAccesses?: string[]
  __httpTestSession?: { user: { id: string; role: string; name: string; email: string } } | null
}

type RouteContext = { params: Promise<Record<string, string>> }
type Handler = (request: NextRequest, context: RouteContext) => Promise<Response>

const state = globalThis as IsolationState

if (process.env.HTTP_TEST_ISOLATE !== "1") {
  console.error("ISOLATION_INACTIVE")
  process.exit(2)
}
if (LIVE_MYSQL_ENABLED !== false) {
  console.error("GARDE_OUVERT")
  process.exit(2)
}
state.__httpOpenConnection = openDisposableConnection

function session(role: string | null) {
  state.__httpTestSession = role
    ? { user: { id: `http-${role.toLowerCase()}`, role, name: "Session HTTP", email: `${role.toLowerCase()}@example.test` } }
    : null
}

function reset() {
  state.__httpIsolationCalls = []
  state.__httpPrismaAccesses = []
  resetExternalCalls()
}

async function main() {
  const restore = installFetchFence()
  const invoice = (await import("../app/api/invoice/[id]/export-word/route")).GET as unknown as Handler
  const proforma = (await import("../app/api/proforma/[id]/export-word/route")).GET as unknown as Handler
  const quote = (await import("../app/api/quote/[id]/export-word/route")).GET as unknown as Handler
  const users = (await import("../app/api/trading/users/route")).GET as unknown as () => Promise<Response>
  const workflow = (await import("../app/api/workflow/[workflowId]/documents/route")).POST as unknown as Handler
  const contact = (await import("../app/api/contact/route")).POST as unknown as (request: NextRequest) => Promise<Response>
  const setToken = (await import("../app/api/client-access/set-token/route")).POST as unknown as (request: NextRequest) => Promise<Response>
  const operation = (await import("../app/api/client-access/operation/route")).POST as unknown as (request: NextRequest) => Promise<Response>
  const share = (await import("../app/api/share/[token]/route")).POST as unknown as Handler
  const devAuth = (await import("../app/api/dev-auth/route")).POST as unknown as (request: NextRequest) => Promise<Response>
  reset()

  const results: Array<Record<string, unknown>> = []

  async function run(name: string, call: () => Promise<Response>) {
    let status: number | null = null
    let text = ""
    let headers: Record<string, string> = {}
    let thrown: string | null = null
    try {
      const response = await call()
      status = response.status
      text = await response.text()
      headers = Object.fromEntries(response.headers.entries())
    } catch (error) {
      thrown = error instanceof Error ? error.message : String(error)
    }
    results.push({
      name,
      status,
      text: text.slice(0, 400),
      headers,
      thrown,
      calls: (state.__httpIsolationCalls ?? []).slice(),
      prisma: (state.__httpPrismaAccesses ?? []).slice(),
      fetch: externalCalls().map((item) => item.url),
    })
    reset()
  }

  const context = (id: string): RouteContext => ({ params: Promise.resolve({ id, token: id, workflowId: id }) })
  const exports: Array<[string, Handler]> = [["invoice", invoice], ["proforma", proforma], ["quote", quote]]
  for (const [label, handler] of exports) {
    for (const role of [null, "CLIENT"]) {
      session(role)
      await run(`${label}-${role ?? "anonyme"}`, () =>
        handler(new NextRequest(`http://127.0.0.1:3000/api/${label}/x/export-word`), context("http-id-inconnu")),
      )
    }
  }

  for (const role of [null, "CLIENT"]) {
    session(role)
    await run(`users-${role ?? "anonyme"}`, () => users())
    const form = new FormData()
    form.set("step", "INVOICE")
    form.set("file", new File(["<svg onload=alert(1)>"], "x.svg", { type: "image/svg+xml" }))
    await run(`workflow-${role ?? "anonyme"}`, () =>
      workflow(new NextRequest("http://127.0.0.1:3000/api/workflow/w/documents", { method: "POST", body: form }), context("http-workflow")),
    )
  }
  session(null)

  const contactBody = {
    name: "Visiteur",
    email: "visiteur@example.test",
    subject: "Sujet",
    message: "<img src=x onerror=alert(1)>",
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  }
  const json = (body: unknown, extra: Record<string, string> = {}) => ({
    method: "POST",
    headers: { "content-type": "application/json", ...extra },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
  await run("contact-hote-localhost-production", () =>
    contact(new NextRequest("http://127.0.0.1:3000/api/contact", json(contactBody, { "x-forwarded-host": "localhost", "x-forwarded-for": "198.51.100.1" }))),
  )
  await run("contact-json-invalide", () =>
    contact(new NextRequest("http://127.0.0.1:3000/api/contact", json("<<<", { "x-forwarded-for": "198.51.100.2" }))),
  )
  await run("contact-tableau", () =>
    contact(new NextRequest("http://127.0.0.1:3000/api/contact", json([], { "x-forwarded-for": "198.51.100.2" }))),
  )
  await run("contact-email-invalide", () =>
    contact(new NextRequest("http://127.0.0.1:3000/api/contact", json({ ...contactBody, email: "<script>@x" }, { "x-forwarded-for": "198.51.100.2" }))),
  )
  await run("contact-champ-objet", () =>
    contact(new NextRequest("http://127.0.0.1:3000/api/contact", json({ ...contactBody, phone: { $ne: 1 } }, { "x-forwarded-for": "198.51.100.2" }))),
  )

  await run("client-token-absent", () => setToken(new NextRequest("http://127.0.0.1:3000/api/client-access/set-token", json({}))))
  await run("client-token-json-invalide", () => setToken(new NextRequest("http://127.0.0.1:3000/api/client-access/set-token", json("<<<"))))
  await run("client-token-forme", () =>
    setToken(new NextRequest("http://127.0.0.1:3000/api/client-access/set-token", json({ token: "' OR 1=1 --" }))),
  )
  await run("client-operation-forme", () =>
    operation(new NextRequest("http://127.0.0.1:3000/api/client-access/operation", json({ token: "<script>alert(1)</script>" }))),
  )

  for (let attempt = 1; attempt <= 11; attempt += 1) {
    await run(`partage-essai-${attempt}`, () =>
      share(
        new NextRequest("http://127.0.0.1:3000/api/share/t", json({ password: `essai-${attempt}` }, { "x-forwarded-for": "203.0.113.7" })),
        context("http-jeton-partage"),
      ),
    )
  }

  for (let attempt = 1; attempt <= 11; attempt += 1) {
    await run(`dev-gate-essai-${attempt}`, () =>
      devAuth(new NextRequest("http://127.0.0.1:3000/api/dev-auth", json({ password: `mauvais-${attempt}` }, { "x-forwarded-for": "203.0.113.8" }))),
    )
  }

  restore()
  console.log(JSON.stringify({ results }))
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exit(1)
})
