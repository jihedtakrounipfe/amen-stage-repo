export const httpIsolationStub = true

export async function put() {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push("blob")
  return { url: "http://127.0.0.1:9/fixture-document", pathname: "http-fixture" }
}

export async function del() {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push("blob")
}

export async function list() {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push("blob")
  return { blobs: [] }
}

export async function head() {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push("blob")
  return null
}
