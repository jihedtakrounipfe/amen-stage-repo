function record(kind) {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push(kind)
}

export class GoogleGenerativeAI {
  static httpIsolationStub = true

  constructor() {
    record("gemini")
  }

  getGenerativeModel() {
    throw new Error("Gemini externe interdit.")
  }
}
