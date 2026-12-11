import { NextRequest } from "next/server"
import { LIVE_MYSQL_ENABLED, openDisposableConnection } from "./connection-gate"
import { externalCalls, installFetchFence, resetExternalCalls } from "./external-fence"
import { prisma } from "@/lib/prisma"
import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenerativeAI } from "@google/generative-ai"
import * as blob from "@vercel/blob"

type IsolationState = {
  __httpOpenConnection?: (raw: string | undefined) => never
  __httpIsolationCalls?: string[]
  __httpPrismaAccesses?: string[]
}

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

async function main() {
const restore = installFetchFence()

function calls() {
  return state.__httpIsolationCalls ?? []
}

function prismaAccesses() {
  return state.__httpPrismaAccesses ?? []
}

function reset() {
  state.__httpIsolationCalls = []
  state.__httpPrismaAccesses = []
  resetExternalCalls()
}

function refused(error: unknown) {
  return String(error instanceof Error ? error.message : error).includes("interdit")
}

let anthropicBlocked = false
let geminiBlocked = false
let blobBlocked = false
try {
  const client = new Anthropic()
  await client.messages.create({ model: "test", messages: [], max_tokens: 1 })
} catch (error) {
  anthropicBlocked = refused(error)
}
try {
  new GoogleGenerativeAI("cle-de-test").getGenerativeModel({ model: "test" })
} catch (error) {
  geminiBlocked = refused(error)
}
try {
  await blob.put("interdit", "x", { access: "public", token: "unused" })
} catch (error) {
  blobBlocked = refused(error)
}
reset()

let gateMessage = ""
try {
  void prisma.opsStock
} catch (error) {
  gateMessage = error instanceof Error ? error.message : String(error)
}
const gateBlocked = gateMessage.includes("Connexion MySQL interdite avant validation.")
reset()

const cron = await import("../app/api/ops/cron/watch/route")
const insights = await import("../app/api/ops/insights/route")
const agents = await import("../app/api/ops/agents/customer-insights/route")

const importEffects = {
  calls: calls().slice(),
  prisma: prismaAccesses().slice(),
  fetch: externalCalls().map((call) => call.url),
}
reset()

async function run(
  name: string,
  handler: (request: NextRequest) => Promise<Response>,
  url: string,
  headers: Record<string, string>,
) {
  const request = new NextRequest(url, { headers })
  let status: number | null = null
  let body: unknown = null
  let thrown: string | null = null
  try {
    const response = await handler(request)
    status = response.status
    body = await response.json()
  } catch (error) {
    thrown = error instanceof Error ? error.message : String(error)
  }
  const result = {
    name,
    status,
    body,
    thrown,
    calls: calls().slice(),
    prisma: prismaAccesses().slice(),
    fetch: externalCalls().map((call) => call.url),
  }
  reset()
  return result
}

const cronUrl = "http://127.0.0.1:3000/api/ops/cron/watch"
const results = [
  await run("cron-absent", cron.GET, cronUrl, {}),
  await run("cron-incorrect", cron.GET, cronUrl, { authorization: "Bearer secret-incorrect-de-test-24" }),
  await run("cron-correct", cron.GET, cronUrl, { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` }),
  await run("insights-invalid", insights.GET, "http://127.0.0.1:3000/api/ops/insights", {
    authorization: "Bearer bearer-invalide-de-test-24",
  }),
  await run("agents-invalid", agents.GET, "http://127.0.0.1:3000/api/ops/agents/customer-insights", {
    authorization: "Bearer bearer-invalide-de-test-24",
  }),
]

restore()
console.log(JSON.stringify({
  stubsRefuseNetwork: anthropicBlocked && geminiBlocked && blobBlocked,
  gateBlocked,
  gateMessage,
  identity: {
    prisma: (prisma as { httpIsolationStub?: boolean }).httpIsolationStub === true,
    anthropic: (Anthropic as { httpIsolationStub?: boolean }).httpIsolationStub === true,
    gemini: (GoogleGenerativeAI as { httpIsolationStub?: boolean }).httpIsolationStub === true,
    blob: (blob as { httpIsolationStub?: boolean }).httpIsolationStub === true,
  },
  importEffects,
  results,
}))
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exit(1)
})
