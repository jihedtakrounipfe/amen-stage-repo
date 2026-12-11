export const httpIsolationStub = true

function record(kind) {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push(kind)
}

export async function auth() {
  record("auth")
  return globalThis.__httpTestSession ?? null
}

export const handlers = {}

export async function signIn() {
  throw new Error("signIn externe interdit.")
}

export async function signOut() {
  throw new Error("signOut externe interdit.")
}
