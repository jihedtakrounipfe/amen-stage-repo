function record(kind) {
  const calls = (globalThis.__httpIsolationCalls ??= [])
  calls.push(kind)
}

export default class Anthropic {
  static httpIsolationStub = true

  constructor() {
    record("anthropic")
  }

  messages = {
    create() {
      throw new Error("Anthropic externe interdit.")
    },
  }
}
