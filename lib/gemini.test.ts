import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { translateText } from "./gemini"

const FAKE_KEY = "gemini-test-key-9f3a"

const savedEnv = {
  key: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL,
  rest: process.env.GEMINI_USE_REST_API,
}

type FetchCall = {
  url: string
  headers: Headers
}

function restoreEnv() {
  if (savedEnv.key === undefined) delete process.env.GEMINI_API_KEY
  else process.env.GEMINI_API_KEY = savedEnv.key
  if (savedEnv.model === undefined) delete process.env.GEMINI_MODEL
  else process.env.GEMINI_MODEL = savedEnv.model
  if (savedEnv.rest === undefined) delete process.env.GEMINI_USE_REST_API
  else process.env.GEMINI_USE_REST_API = savedEnv.rest
}

function installFetch(
  handler: (url: string, init: RequestInit | undefined) => Response | Promise<Response>,
) {
  const original = globalThis.fetch
  const calls: FetchCall[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, headers: new Headers(init?.headers) })
    return handler(url, init)
  }) as typeof fetch
  return {
    calls,
    restore() {
      globalThis.fetch = original
    },
  }
}

function assertRequestHidesKey(call: FetchCall) {
  const parsed = new URL(call.url)
  assert.equal(parsed.searchParams.has("key"), false)
  assert.equal(parsed.search.includes("key="), false)
  assert.equal(call.url.includes(FAKE_KEY), false)
  assert.equal(call.headers.get("x-goog-api-key"), FAKE_KEY)
}

describe("authentification Gemini", { concurrency: false }, () => {
  afterEach(() => {
    restoreEnv()
  })

  it("retourne sans requête réseau lorsqu'aucune clé n'est configurée", async () => {
    delete process.env.GEMINI_API_KEY
    delete process.env.GEMINI_MODEL
    const network = installFetch(() => {
      throw new Error("requête réseau inattendue")
    })

    try {
      await assert.rejects(
        () => translateText({ text: "bonjour", sourceLang: "fr", targetLang: "en" }),
        /GEMINI_API_KEY is not set/,
      )
      assert.equal(network.calls.length, 0)
    } finally {
      network.restore()
    }
  })

  it("n'expose pas la clé dans l'URL ni dans les erreurs de liste", async () => {
    process.env.GEMINI_API_KEY = FAKE_KEY
    delete process.env.GEMINI_MODEL
    delete process.env.GEMINI_USE_REST_API
    const logged: string[] = []
    const originalError = console.error
    const originalWarn = console.warn
    console.error = (...args: unknown[]) => {
      logged.push(args.map((part) => String(part)).join(" "))
    }
    console.warn = (...args: unknown[]) => {
      logged.push(args.map((part) => String(part)).join(" "))
    }
    const network = installFetch((url) => {
      throw new Error(`échec réseau ${url}?key=${FAKE_KEY}`)
    })

    try {
      await assert.rejects(
        () => translateText({ text: "bonjour", sourceLang: "fr", targetLang: "en" }),
        (error: unknown) => {
          assert.ok(error instanceof Error)
          assert.equal(error.message.includes(FAKE_KEY), false)
          return true
        },
      )
      assert.ok(network.calls.length > 0)
      for (const call of network.calls) {
        assertRequestHidesKey(call)
      }
      assert.equal(logged.join("\n").includes(FAKE_KEY), false)
    } finally {
      console.error = originalError
      console.warn = originalWarn
      network.restore()
    }
  })

  it("récupère les modèles puis traduit avec la clé dans l'en-tête", async () => {
    process.env.GEMINI_API_KEY = FAKE_KEY
    delete process.env.GEMINI_MODEL
    delete process.env.GEMINI_USE_REST_API
    const network = installFetch((url) => {
      if (url === "https://generativelanguage.googleapis.com/v1beta/models") {
        return new Response(null, { status: 404 })
      }
      if (url === "https://generativelanguage.googleapis.com/v1/models") {
        return Response.json({
          models: [
            { name: "models/ignored", supportedGenerationMethods: ["embedContent"] },
            { name: "bare-name", supportedGenerationMethods: ["generateContent"] },
            { name: "models/gemini-1.5-flash", supportedGenerationMethods: ["generateContent"] },
          ],
        })
      }
      if (url === "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent") {
        return Response.json({
          candidates: [{ content: { parts: [{ text: "hello" }] } }],
        })
      }
      return new Response("réponse inattendue", { status: 500 })
    })

    try {
      const translated = await translateText({
        text: "bonjour",
        sourceLang: "fr",
        targetLang: "en",
      })
      assert.equal(translated, "hello")
      assert.deepEqual(
        network.calls.map((call) => call.url),
        [
          "https://generativelanguage.googleapis.com/v1beta/models",
          "https://generativelanguage.googleapis.com/v1/models",
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
        ],
      )
      for (const call of network.calls) {
        assertRequestHidesKey(call)
      }
    } finally {
      network.restore()
    }
  })
})
