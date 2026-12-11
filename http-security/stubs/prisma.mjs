export const httpIsolationStub = true

function block(prop) {
  const accesses = (globalThis.__httpPrismaAccesses ??= [])
  accesses.push(String(prop))
  const open = globalThis.__httpOpenConnection
  if (typeof open !== "function") {
    throw new Error("Garde de connexion absent.")
  }
  open(process.env.DATABASE_URL)
}

export const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === "then" || prop === Symbol.toStringTag || prop === "constructor" || prop === Symbol.toPrimitive) {
        return undefined
      }
      if (prop === "httpIsolationStub") return true
      block(prop)
    },
  },
)
