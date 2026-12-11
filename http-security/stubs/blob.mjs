export const httpIsolationStub = true

function blocked(name) {
  return () => {
    const calls = (globalThis.__httpIsolationCalls ??= [])
    calls.push("blob")
    throw new Error(`Blob externe interdit: ${name}.`)
  }
}

export const put = blocked("put")
export const del = blocked("del")
export const list = blocked("list")
export const head = blocked("head")
