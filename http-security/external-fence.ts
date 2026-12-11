export type ExternalCall = { kind: "fetch"; url: string }

const calls: ExternalCall[] = []

export function externalCalls(): ExternalCall[] {
  return calls.slice()
}

export function resetExternalCalls(): void {
  calls.length = 0
}

export function installFetchFence(): () => void {
  const previous = globalThis.fetch
  globalThis.fetch = async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ kind: "fetch", url })
    throw new Error("Appel reseau externe interdit.")
  }
  return () => {
    globalThis.fetch = previous
  }
}

export function installFixtureFetch(allowedUrl: string): () => void {
  const previous = globalThis.fetch
  globalThis.fetch = async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ kind: "fetch", url })
    if (url !== allowedUrl) throw new Error("Appel reseau externe interdit.")
    return new Response("contenu-fixture", { status: 200, headers: { "content-type": "text/plain" } })
  }
  return () => {
    globalThis.fetch = previous
  }
}
